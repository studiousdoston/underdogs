import bcrypt from "bcryptjs";
import { MemberType } from "../libs/enums/member.enum.js";
import { LoginInput, Member, MemberInput } from "../libs/types/member.js";
import Errors, { HttpCode, Message } from "../libs/utils/Errors.js";
import MemberModel from "../schema/Member.model.js";

class MemberService {
  private readonly memberModel: typeof MemberModel;

  constructor() {
    this.memberModel = MemberModel;
  }

  //!----- processSignup -----//
  public async processSignup(input: MemberInput): Promise<Member> {
    const exist = await this.memberModel
      .findOne({ memberType: MemberType.ADMIN })
      .exec();
    if (exist) throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);

    const salt = await bcrypt.genSalt();
    input.memberPassword = await bcrypt.hash(input.memberPassword, salt);

    try {
      const result = await this.memberModel.create(input);
      result.memberPassword = "";
      return result;
    } catch (err) {
      console.log("ERROR in processSignup:", err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
  }
  //!----- processLogin -----//
  public async processLogin(input: LoginInput): Promise<Member> {
    //* Find member by nick but only fetch NICK + PASSWORD.
    const member = await this.memberModel
      .findOne(
        { memberEmail: input.memberEmail }, //FILTER
        { memberNick: 1, memberPassword: 1 }, //PROJECTION
      )
      .exec();
    if (!member) throw new Errors(HttpCode.NOT_FOUND, Message.NO_MEMBER_NICK);

    if (!member.memberPassword) {
      throw new Errors(
        HttpCode.INTERNAL_SERVER_ERROR,
        Message.SOMETHING_WENT_WRONG,
      );
    }

    const isMatch = await bcrypt.compare(
      input.memberPassword,
      member.memberPassword,
    );

    if (!isMatch)
      throw new Errors(HttpCode.UNAUTHORIZED, Message.WRONG_PASSWORD);
    //* Return full member doc (no just nick and password)

    const result = await this.memberModel.findById(member._id).exec();
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_MEMBER_NICK);

    return result;
  }
}

export default MemberService;
