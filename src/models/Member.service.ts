import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import {
  FORMER_CUSTOMER,
  MemberStatus,
  MemberType,
} from "../libs/enums/member.enum.js";
import {
  LoginInput,
  LoginResult,
  Member,
  MemberInput,
  MemberListPage,
  MemberRow,
  PasswordInput,
} from "../libs/types/member.js";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import MemberModel from "../schema/Member.model.js";
import { shapeIntoMongooseObjectId } from "../libs/config.js";
import { isObjectIdText } from "../libs/utils/objectId.js";
import { HandleMongooseError } from "../libs/utils/handleMongooseError.js";
import { throwIfDuplicateMember } from "../libs/utils/duplicateKey.js";
import {
  isFilledText,
  toValidNewPassword,
  toValidNick,
} from "../libs/utils/memberRules.js";
import { AdminListQuery } from "../libs/utils/adminList.js";
import { DEFAULT_PAGE_SIZE, findPage } from "../libs/utils/pagination.js";
import { orNull } from "../libs/utils/orNull.js";
import { normalizePhone } from "../libs/utils/phone.js";
import { containsText, startsWithText } from "../libs/utils/searchText.js";
import { Period } from "../libs/utils/shopTime.js";

//* Compared against when the email is unknown, so both cases take the same time
const DUMMY_PASSWORD_HASH = bcrypt.hashSync("no-such-member", 10);

//* All the admin's customer page shows; the addresses come from AddressService
const CUSTOMER_FIELDS =
  "memberNick memberEmail memberPhone memberImage memberStatus createdAt";

//* All the admin's Users list shows
const USER_ROW_FIELDS =
  "memberNick memberEmail memberPhone memberStatus createdAt";

const PHONE_PART = /^\+?\d+$/;

type LoginMember = {
  _id: unknown;
  memberPassword?: string;
  memberPasswordChangedAt?: Date;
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
    if (await this.hasAdmin())
      throw new Errors(HttpCode.BAD_REQUEST, Message.ADMIN_EXISTS);

    const newMember = await this.toNewMember(input);

    try {
      const result = await this.memberModel.create(newMember);
      result.memberPassword = "";
      return result;
    } catch (err) {
      console.log("ERROR in processSignup:", err);
      this.throwSignupError(err);
    }
  }
  //!----- hasAdmin -----//
  //* There is only one admin: the signup is open until the first one exists
  public async hasAdmin(): Promise<boolean> {
    const admin = await this.memberModel
      .exists({ memberType: MemberType.ADMIN })
      .exec();
    return admin !== null;
  }

  //!----- canSignUpAdmin -----//
  //* For the "Sign up" links: not shown if it can't be checked
  public async canSignUpAdmin(): Promise<boolean> {
    return (await orNull(this.hasAdmin())) === false;
  }

  //!----- processLogin -----//
  //* Only looks for admin accounts, so a customer (also a blocked one) gets the same answer as for a wrong password
  public async processLogin(input: LoginInput): Promise<Member> {
    this.assertLoginInput(input);
    const found = await this.findMemberForLogin(input.memberEmail, {
      memberType: MemberType.ADMIN,
    });
    const member = await this.checkPassword(found, input.memberPassword);
    this.assertNotBlocked(member);

    const result = await this.memberModel.findById(member._id).exec();
    if (!result)
      throw new Errors(HttpCode.UNAUTHORIZED, Message.WRONG_CREDENTIALS);

    return result;
  }
  //!----- getUsers -----//
  //* One page of the customers, newest first. A page past the end gives the last page
  public async getUsers(query: AdminListQuery): Promise<MemberListPage> {
    const filter = this.toUsersFilter(query);
    const total = await this.memberModel.countDocuments(filter).exec();
    const { page, totalPages } = findPage(total, query.page);

    const rows = await this.memberModel
      .find(filter)
      .select(USER_ROW_FIELDS)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * DEFAULT_PAGE_SIZE)
      .limit(DEFAULT_PAGE_SIZE)
      .lean<MemberRow[]>()
      .exec();
    return { rows, total, page, totalPages };
  }

  //!----- countNewCustomers -----//
  //* For the admin home. Deleted accounts are gone, so they don't count
  public async countNewCustomers({ from, to }: Period): Promise<number> {
    return this.memberModel
      .countDocuments({
        memberType: MemberType.USER,
        createdAt: { $gte: from, $lt: to },
      })
      .exec();
  }

  //!----- getCustomer -----//
  //* One customer for the admin; an admin account is a 404, like an unknown id
  public async getCustomer(memberId: unknown): Promise<Member> {
    const customer = await this.memberModel
      .findOne({
        _id: this.toMemberObjectId(memberId),
        memberType: MemberType.USER,
      })
      .select(CUSTOMER_FIELDS)
      .lean<Member>()
      .exec();
    if (!customer)
      throw new Errors(HttpCode.NOT_FOUND, Message.CUSTOMER_NOT_FOUND);
    return customer;
  }

  //!----- getCustomerNick -----//
  //* For the title of the orders of one customer; null if the member is gone
  public async getCustomerNick(memberId: string): Promise<string | null> {
    const member = await this.memberModel
      .findById(shapeIntoMongooseObjectId(memberId))
      .select("memberNick")
      .lean()
      .exec();
    return member?.memberNick ?? null;
  }

  //!----- getCustomerName -----//
  //* For the title of the reviews or messages of one customer; undefined if the list is about all customers
  public async getCustomerName(memberId?: string): Promise<string | undefined> {
    if (!memberId) return undefined;
    return (await this.getCustomerNick(memberId)) ?? FORMER_CUSTOMER;
  }

  //!----- updateMemberStatus -----//
  //* Raw values from the body. Only customers can be changed, and only their status
  public async updateMemberStatus(
    memberId: unknown,
    status: unknown,
  ): Promise<Member> {
    const customerId = this.toMemberObjectId(memberId);
    const memberStatus = this.toMemberStatus(status);
    return this.saveCustomerStatus(customerId, memberStatus);
  }

  //*     SPA     *//
  //!----- signup -----//
  public async signup(input: MemberInput): Promise<Member> {
    const newMember = await this.toNewMember(input);

    try {
      const result = await this.memberModel.create(newMember); //CALL
      result.memberPassword = "";
      return result.toJSON();
    } catch (err) {
      console.log("ERROR, model:signup", err);
      this.throwSignupError(err);
    }
  }

  //!----- login -----//
  //* passwordChangedAt comes from the same read as the hash, so a login with the old password
  //* during a password change can't stay valid
  public async login(input: LoginInput): Promise<LoginResult> {
    this.assertLoginInput(input);
    const found = await this.findMemberForLogin(input.memberEmail);
    const member = await this.checkPassword(found, input.memberPassword);
    this.assertNotBlocked(member);

    const result = await this.memberModel.findById(member._id).lean().exec();
    if (!result)
      throw new Errors(HttpCode.UNAUTHORIZED, Message.WRONG_CREDENTIALS);

    result.memberPassword = "";
    return {
      member: result,
      passwordChangedAt: member.memberPasswordChangedAt?.getTime(),
    };
  }

  //!----- verifyLogin -----//
  //* The fresh member without the password, or a 401 that says why this login is over
  public async verifyLogin(
    memberId: string,
    passwordChangedAt?: number,
  ): Promise<Member> {
    const found = await this.memberModel
      .findById(shapeIntoMongooseObjectId(memberId))
      .select("+memberPasswordChangedAt")
      .lean<Member>()
      .exec();
    if (!found)
      throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
    if (found.memberStatus === MemberStatus.BLOCK)
      throw new Errors(HttpCode.UNAUTHORIZED, Message.BLOCKED_USER);

    const { memberPasswordChangedAt, ...member } = found;
    if (memberPasswordChangedAt?.getTime() !== passwordChangedAt)
      throw new Errors(HttpCode.UNAUTHORIZED, Message.PASSWORD_CHANGED);
    return member;
  }

  //!----- changePassword -----//
  //* Returns the time of the change, for the session of this device
  public async changePassword(
    memberId: string,
    input: PasswordInput,
  ): Promise<number> {
    const newPassword = toValidNewPassword(input.newPassword);
    const currentHash = await this.getPasswordHash(memberId);
    await this.assertCurrentPassword(input.currentPassword, currentHash);
    await this.assertPasswordIsNew(newPassword, currentHash);
    return this.savePassword(memberId, newPassword);
  }

  //*     HELPERS     *//
  //!----- toUsersFilter -----//
  private toUsersFilter({ search, status }: AdminListQuery) {
    return {
      memberType: MemberType.USER,
      ...(status && { memberStatus: status as MemberStatus }),
      ...(search && { $or: this.toSearchConditions(search) }),
    };
  }

  //!----- toSearchConditions -----//
  //* Name, email or phone. A phone is also found when it is typed with spaces, dashes or +82
  private toSearchConditions(search: string) {
    const text = containsText(search);
    const conditions = [
      { memberNick: text },
      { memberEmail: text },
      { memberPhone: text },
    ];
    const phone = normalizePhone(search);
    if (!PHONE_PART.test(phone)) return conditions;

    //* A country code is only at the start of a number
    const phoneText = search.startsWith("+")
      ? startsWithText(phone)
      : containsText(phone);
    return [...conditions, { memberPhone: phoneText }];
  }

  //!----- toMemberObjectId -----//
  private toMemberObjectId(memberId: unknown): Member["_id"] {
    if (!isObjectIdText(memberId))
      throw new Errors(HttpCode.BAD_REQUEST, Message.WRONG_MEMBER_ID);
    return shapeIntoMongooseObjectId(memberId);
  }

  //!----- toMemberStatus -----//
  //* Only the exact enum values get through, never the raw body value
  private toMemberStatus(status: unknown): MemberStatus {
    const memberStatus = Object.values(MemberStatus).find((s) => s === status);
    if (!memberStatus)
      throw new Errors(HttpCode.BAD_REQUEST, Message.WRONG_MEMBER_STATUS);
    return memberStatus;
  }

  //!----- saveCustomerStatus -----//
  //* The customer check is part of the update itself: an admin account is a 404, like an unknown id
  private async saveCustomerStatus(
    customerId: Member["_id"],
    memberStatus: MemberStatus,
  ): Promise<Member> {
    const result = await this.memberModel
      .findOneAndUpdate(
        { _id: customerId, memberType: MemberType.USER },
        { $set: { memberStatus } },
        { new: true, runValidators: true },
      )
      .exec();
    if (!result)
      throw new Errors(HttpCode.NOT_FOUND, Message.CUSTOMER_NOT_FOUND);
    return result;
  }

  //!----- toNewMember -----//
  //* Rules shared by both signups; returns a copy with the trimmed username and the hash
  private async toNewMember(input: MemberInput): Promise<MemberInput> {
    const memberNick = toValidNick(input.memberNick);
    const password = toValidNewPassword(input.memberPassword);
    return {
      ...input,
      memberNick,
      memberPassword: await this.hashPassword(password),
    };
  }

  //!----- getPasswordHash -----//
  private async getPasswordHash(memberId: string): Promise<string> {
    const member = await this.memberModel
      .findById(shapeIntoMongooseObjectId(memberId), { memberPassword: 1 })
      .lean<LoginMember>()
      .exec();
    if (!member?.memberPassword)
      throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return member.memberPassword;
  }

  //!----- assertCurrentPassword -----//
  //* 400 and not 401, because the customer is logged in
  private async assertCurrentPassword(
    password: unknown,
    currentHash: string,
  ): Promise<void> {
    const isMatch =
      isFilledText(password) && (await bcrypt.compare(password, currentHash));
    if (!isMatch)
      throw new Errors(HttpCode.BAD_REQUEST, Message.WRONG_CURRENT_PASSWORD);
  }

  //!----- assertPasswordIsNew -----//
  //* Compared with the hash, so an old password over 72 bytes can't be reused in its short form
  private async assertPasswordIsNew(
    newPassword: string,
    currentHash: string,
  ): Promise<void> {
    if (await bcrypt.compare(newPassword, currentHash))
      throw new Errors(HttpCode.BAD_REQUEST, Message.SAME_PASSWORD);
  }

  //!----- savePassword -----//
  private async savePassword(
    memberId: string,
    newPassword: string,
  ): Promise<number> {
    const memberPassword = await this.hashPassword(newPassword);
    const memberPasswordChangedAt = new Date();
    const result = await this.memberModel
      .updateOne(
        { _id: shapeIntoMongooseObjectId(memberId) },
        { $set: { memberPassword, memberPasswordChangedAt } },
      )
      .exec();
    if (!result.matchedCount)
      throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return memberPasswordChangedAt.getTime();
  }

  //!----- assertLoginInput -----//
  //* Only plain non-empty strings, so an object like { $ne: null } never reaches the query
  private assertLoginInput(input: LoginInput | undefined): void {
    if (
      !isFilledText(input?.memberEmail) ||
      !isFilledText(input?.memberPassword)
    ) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.MISSING_CREDENTIALS);
    }
  }

  //!----- hashPassword -----//
  private async hashPassword(password: string): Promise<string> {
    const salt = await bcrypt.genSalt();
    return bcrypt.hash(password, salt);
  }

  //!----- findMemberForLogin -----//
  private async findMemberForLogin(
    memberEmail: string,
    only: Partial<Pick<Member, "memberType">> = {},
  ): Promise<LoginMember | null> {
    return this.memberModel
      .findOne(
        { memberEmail, ...only },
        { memberPassword: 1, memberPasswordChangedAt: 1, memberStatus: 1 },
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
    throwIfDuplicateMember(err);
    if (err instanceof mongoose.Error.ValidationError) HandleMongooseError(err);
    throw err;
  }
}

export default MemberService;
