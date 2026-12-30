import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { MemberStatus, MemberType } from "../libs/enums/member.enum.js";
import {
  LoginInput,
  Member,
  MemberInput,
  MemberUpdateInput,
} from "../libs/types/member.js";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import MemberModel from "../schema/Member.model.js";
import { shapeIntoMongooseObjectId } from "../libs/config.js";
import { HandleMongooseError } from "../libs/utils/handleMongooseError.js";

const DUPLICATE_KEY = 11000;
//* Compared against when the email is unknown, so both cases take the same time
const DUMMY_PASSWORD_HASH = bcrypt.hashSync("no-such-member", 10);

type LoginMember = {
  _id: unknown;
  memberPassword?: string;
  memberStatus?: MemberStatus;
};

class MemberService {
  private readonly memberModel: typeof MemberModel;

  constructor() {
    this.memberModel = MemberModel;
  }

  //*     SSR     *//
  //!----- processSignup -----//
  public async processSignup(input: MemberInput): Promise<Member> {
    const exist = await this.memberModel
      .findOne({ memberType: MemberType.ADMIN })
      .exec();
    if (exist) throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);

    this.assertSignupPassword(input.memberPassword);
    input.memberPassword = await this.hashPassword(input.memberPassword);

    try {
      const result = await this.memberModel.create(input);
      result.memberPassword = "";
      return result;
    } catch (err) {
      console.log("ERROR in processSignup:", err);
      this.throwSignupError(err);
    }
  }
  //!----- processLogin -----//
  public async processLogin(input: LoginInput): Promise<Member> {
    this.assertLoginInput(input);
    const found = await this.findMemberForLogin(input.memberEmail);
    const member = await this.checkPassword(found, input.memberPassword);
    this.assertNotBlocked(member);

    const result = await this.memberModel.findById(member._id).exec();
    if (!result)
      throw new Errors(HttpCode.UNAUTHORIZED, Message.WRONG_CREDENTIALS);

    return result;
  }
  //!----- getUsers -----//
  public async getUsers(): Promise<Member[]> {
    const result = await this.memberModel
      .find({ memberType: MemberType.USER })
      .exec();

    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

    return result;
  }
  //!----- updateChosenUser -----//
  public async updateChosenUser(input: MemberUpdateInput): Promise<Member> {
    input._id = shapeIntoMongooseObjectId(input._id);
    const result = await this.memberModel
      .findByIdAndUpdate({ _id: input._id }, input, {
        new: true,
        runValidators: true,
      })
      .exec();
    if (!result) throw new Errors(HttpCode.NOT_MODIFIED, Message.UPDATE_FAILED);

    return result;
  }

  //*     SPA     *//
  //!----- signup -----//
  public async signup(input: MemberInput): Promise<Member> {
    this.assertSignupPassword(input.memberPassword);
    input.memberPassword = await this.hashPassword(input.memberPassword);

    try {
      const result = await this.memberModel.create(input); //CALL
      result.memberPassword = "";
      return result.toJSON();
    } catch (err) {
      console.log("ERROR, model:signup", err);
      this.throwSignupError(err);
    }
  }

  //!----- login -----//
  public async login(input: LoginInput): Promise<Member> {
    this.assertLoginInput(input);
    const found = await this.findMemberForLogin(input.memberEmail, {
      memberStatus: { $ne: MemberStatus.DELETE },
    });
    const member = await this.checkPassword(found, input.memberPassword);
    this.assertNotBlocked(member);

    const result = await this.memberModel.findById(member._id).lean().exec();
    if (!result)
      throw new Errors(HttpCode.UNAUTHORIZED, Message.WRONG_CREDENTIALS);

    result.memberPassword = "";
    return result;
  }

  //*     HELPERS     *//
  //!----- assertLoginInput -----//
  //* Only plain non-empty strings, so an object like { $ne: null } never reaches the query
  private assertLoginInput(input: LoginInput | undefined): void {
    if (
      !this.isFilledText(input?.memberEmail) ||
      !this.isFilledText(input?.memberPassword)
    ) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.MISSING_CREDENTIALS);
    }
  }

  //!----- assertSignupPassword -----//
  private assertSignupPassword(password: unknown): void {
    if (!this.isFilledText(password)) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.MISSING_PASSWORD);
    }
  }

  //!----- isFilledText -----//
  private isFilledText(value: unknown): value is string {
    return typeof value === "string" && value.trim() !== "";
  }

  //!----- hashPassword -----//
  private async hashPassword(password: string): Promise<string> {
    const salt = await bcrypt.genSalt();
    return bcrypt.hash(password, salt);
  }

  //!----- findMemberForLogin -----//
  private async findMemberForLogin(
    memberEmail: string,
    extraFilter: Record<string, unknown> = {},
  ): Promise<LoginMember | null> {
    return this.memberModel
      .findOne(
        { memberEmail, ...extraFilter },
        { memberPassword: 1, memberStatus: 1 },
      )
      .lean<LoginMember>()
      .exec();
  }

  //!----- checkPassword -----//
  //* Unknown email and wrong password give the same 401, so nobody can tell which emails exist
  private async checkPassword(
    member: LoginMember | null,
    password: string,
  ): Promise<LoginMember> {
    const hash = member?.memberPassword || DUMMY_PASSWORD_HASH;
    const isMatch = await bcrypt.compare(password, hash);
    if (!member?.memberPassword || !isMatch) {
      throw new Errors(HttpCode.UNAUTHORIZED, Message.WRONG_CREDENTIALS);
    }
    return member;
  }

  //!----- assertNotBlocked -----//
  //* Called only after the password matched, so only the owner learns the account is blocked
  private assertNotBlocked(member: LoginMember): void {
    if (member.memberStatus === MemberStatus.BLOCK) {
      throw new Errors(HttpCode.FORBIDDEN, Message.BLOCKED_USER);
    }
  }

  //!----- throwSignupError -----//
  //* Duplicate key → message for the taken field; validation → its own 400; anything else stays a 500
  private throwSignupError(err: unknown): never {
    const duplicate = err as { code?: unknown; keyPattern?: object };
    if (duplicate?.code === DUPLICATE_KEY) {
      throw new Errors(
        HttpCode.BAD_REQUEST,
        this.duplicateFieldMessage(duplicate.keyPattern),
      );
    }
    if (err instanceof mongoose.Error.ValidationError) HandleMongooseError(err);
    throw err;
  }

  //!----- duplicateFieldMessage -----//
  //* keyPattern names the unique index that was hit, e.g. { memberEmail: 1 }
  private duplicateFieldMessage(keyPattern: object = {}): Message {
    if ("memberEmail" in keyPattern) return Message.USED_EMAIL;
    if ("memberNick" in keyPattern) return Message.USED_NICK;
    return Message.USED_NICK_EMAIL;
  }
}

export default MemberService;
