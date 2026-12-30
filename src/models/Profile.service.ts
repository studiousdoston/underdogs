import { UpdateQuery } from "mongoose";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { shapeIntoMongooseObjectId } from "../libs/config.js";
import { Member, ProfileInput } from "../libs/types/member.js";
import { throwIfDuplicateMember } from "../libs/utils/duplicateKey.js";
import { toTrimmedText, toValidNick } from "../libs/utils/memberRules.js";
import { deletePhotoFile, savePhotoFile } from "../libs/utils/memberPhoto.js";
import MemberModel from "../schema/Member.model.js";

const PHONE_SEPARATORS = /[\s\-.()[\]]/g;
const KOREAN_PREFIX = /^\+820?/; //* the 0 is for "+82 (0)10..."
const KOREAN_PHONE = /^0\d{8,10}$/;
const FOREIGN_PHONE = /^\+[1-9]\d{7,14}$/; //* no country code starts with 0
const PHONE_RULE =
  "Enter a Korean number, or an international one starting with +.";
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
    if (memberNick !== undefined) set.memberNick = toValidNick(memberNick);

    const phone = memberPhone === undefined ? "" : this.toPhone(memberPhone);
    if (phone) set.memberPhone = phone;

    const removePhone = memberPhone !== undefined && !phone;
    return {
      $set: set,
      ...(removePhone && { $unset: { memberPhone: 1 } }),
    };
  }

  //!----- toPhone -----//
  //* Empty text stays empty, which means: remove the phone
  private toPhone(value: unknown): string {
    const text = toTrimmedText(value, "memberPhone");
    if (!text) return "";

    const phone = this.normalizePhone(text);
    if (!KOREAN_PHONE.test(phone) && !FOREIGN_PHONE.test(phone))
      throw new Errors(HttpCode.BAD_REQUEST, PHONE_RULE);
    return phone;
  }

  //!----- normalizePhone -----//
  //* "010-1234 5678" and "+82 10-1234-5678" -> "01012345678", so one number can't be used twice.
  //* "+998 (90) 123.45.67" -> "+998901234567"
  private normalizePhone(text: string): string {
    return text.replace(PHONE_SEPARATORS, "").replace(KOREAN_PREFIX, "0");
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
