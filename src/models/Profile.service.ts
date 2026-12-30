import { UpdateQuery } from "mongoose";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { shapeIntoMongooseObjectId } from "../libs/config.js";
import { Member, ProfileInput } from "../libs/types/member.js";
import { throwIfDuplicateMember } from "../libs/utils/duplicateKey.js";
import { deletePhotoFile, savePhotoFile } from "../libs/utils/memberPhoto.js";
import MemberModel from "../schema/Member.model.js";

const NICK_MIN = 2;
const NICK_MAX = 20;
const PHONE_FORMAT = /^0\d{8,10}$/;
const NICK_RULE = `Username must be ${NICK_MIN} to ${NICK_MAX} characters.`;
const PHONE_RULE = "Phone number must be 9 to 11 digits and start with 0.";
const NOTHING_TO_UPDATE = "Send memberNick or memberPhone to update";

class ProfileService {
  private readonly memberModel: typeof MemberModel;

  constructor() {
    this.memberModel = MemberModel;
  }

  //!----- updateProfile -----//
  //* Changes only the sent fields; an empty phone is removed from the document
  public async updateProfile(
    memberId: string,
    input: ProfileInput,
  ): Promise<Member> {
    const update = this.toProfileUpdate(input);

    try {
      const result = await this.memberModel
        .findByIdAndUpdate(shapeIntoMongooseObjectId(memberId), update, {
          returnDocument: "after",
        })
        .lean<Member>()
        .exec();
      return this.assertFound(result);
    } catch (err) {
      throwIfDuplicateMember(err);
      throw err;
    }
  }

  //!----- updatePhoto -----//
  //* The old file is deleted only after the database points to the new one
  public async updatePhoto(memberId: string, photo?: Buffer): Promise<Member> {
    if (!photo?.length)
      throw new Errors(HttpCode.BAD_REQUEST, Message.PHOTO_MISSING);

    const newPath = await savePhotoFile(photo);
    const oldPath = await this.storeNewPhoto(memberId, newPath);
    await deletePhotoFile(oldPath);

    return this.findMember(memberId);
  }

  //!----- deletePhoto -----//
  //* Also succeeds when the member has no photo
  public async deletePhoto(memberId: string): Promise<Member> {
    const oldPath = await this.swapMemberImage(memberId, {
      $unset: { memberImage: 1 },
    });
    await deletePhotoFile(oldPath);

    return this.findMember(memberId);
  }

  //*     HELPERS     *//
  //!----- toProfileUpdate -----//
  private toProfileUpdate(input: ProfileInput): UpdateQuery<Member> {
    const { memberNick, memberPhone } = input;
    if (memberNick === undefined && memberPhone === undefined)
      throw new Errors(HttpCode.BAD_REQUEST, NOTHING_TO_UPDATE);

    const set: { memberNick?: string; memberPhone?: string } = {};
    if (memberNick !== undefined) set.memberNick = this.toNick(memberNick);

    const phone = memberPhone === undefined ? "" : this.toPhone(memberPhone);
    if (phone) set.memberPhone = phone;

    const removePhone = memberPhone !== undefined && !phone;
    return {
      $set: set,
      ...(removePhone && { $unset: { memberPhone: 1 } }),
    };
  }

  //!----- toNick -----//
  private toNick(value: unknown): string {
    const nick = this.toTrimmedText(value, "memberNick");
    if (nick.length < NICK_MIN || nick.length > NICK_MAX)
      throw new Errors(HttpCode.BAD_REQUEST, NICK_RULE);
    return nick;
  }

  //!----- toPhone -----//
  //* "010-1234 5678" -> "01012345678"; empty text stays empty, which means: remove the phone
  private toPhone(value: unknown): string {
    const text = this.toTrimmedText(value, "memberPhone");
    if (!text) return "";

    const digits = text.replace(/[\s-]/g, "");
    if (!PHONE_FORMAT.test(digits))
      throw new Errors(HttpCode.BAD_REQUEST, PHONE_RULE);
    return digits;
  }

  //!----- toTrimmedText -----//
  private toTrimmedText(value: unknown, field: string): string {
    if (typeof value !== "string")
      throw new Errors(HttpCode.BAD_REQUEST, `${field} must be text`);
    return value.trim();
  }

  //!----- storeNewPhoto -----//
  //* If the database update fails, the new file is deleted again
  private async storeNewPhoto(
    memberId: string,
    newPath: string,
  ): Promise<string | undefined> {
    try {
      return await this.swapMemberImage(memberId, {
        $set: { memberImage: newPath },
      });
    } catch (err) {
      await deletePhotoFile(newPath);
      throw err;
    }
  }

  //!----- swapMemberImage -----//
  //* Returns the previous path from the same update, so parallel uploads can't leave a file behind
  private async swapMemberImage(
    memberId: string,
    update: UpdateQuery<Member>,
  ): Promise<string | undefined> {
    const before = await this.memberModel
      .findByIdAndUpdate(shapeIntoMongooseObjectId(memberId), update, {
        returnDocument: "before",
      })
      .select("memberImage")
      .lean<Member>()
      .exec();
    return this.assertFound(before).memberImage;
  }

  //!----- findMember -----//
  //* memberPassword is select: false in the schema, so it is never part of the result
  private async findMember(memberId: string): Promise<Member> {
    const result = await this.memberModel
      .findById(shapeIntoMongooseObjectId(memberId))
      .lean<Member>()
      .exec();
    return this.assertFound(result);
  }

  //!----- assertFound -----//
  private assertFound(member: Member | null): Member {
    if (!member) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return member;
  }
}

export default ProfileService;
