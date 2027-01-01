import { Session } from "express-session";
import { Request } from "express";
import { MemberStatus, MemberType } from "../enums/member.enum.js";
import { ObjectId } from "mongoose";
import { MemberAddress } from "./address.js";
export interface Member {
  _id: ObjectId;
  memberType: MemberType;
  memberStatus: MemberStatus;
  memberNick: string;
  memberPhone?: string;
  memberEmail: string;
  memberPassword?: string;
  memberPasswordChangedAt?: Date;
  memberReviewsSeenAt?: Date; // private, only for NewsService
  memberOrdersSeenAt?: Date; // private, only for NewsService
  memberMessagesSeenAt?: Date; // private, only for NewsService
  memberAddress?: string;
  memberAddresses?: MemberAddress[];
  memberDescription?: string;
  memberImage?: string;
  memberPoints: number;
  createdAt: Date;
  updatedAt: Date;
}

//* One row of the admin Users list
export type MemberRow = Pick<
  Member,
  | "_id"
  | "memberNick"
  | "memberEmail"
  | "memberPhone"
  | "memberStatus"
  | "createdAt"
>;

export interface MemberListPage {
  rows: MemberRow[];
  total: number;
  page: number; // the last page if the asked one doesn't exist
  totalPages: number;
}

export interface MemberInput {
  memberType?: MemberType;
  memberStatus?: MemberStatus;
  memberNick: string;
  memberEmail: string;
  memberPassword: string;
  memberAddress?: string;
  memberDescription?: string;
  memberImage?: string;
  memberPoints?: number;
}

export interface LoginInput {
  memberEmail: string;
  memberPassword: string;
}

//* passwordChangedAt goes into the session, never into an answer
export interface LoginResult {
  member: Member;
  passwordChangedAt?: number;
}

//* Raw values from the body; MemberService checks them
export interface PasswordInput {
  currentPassword?: unknown;
  newPassword?: unknown;
}

//* Raw values from the body; ProfileService checks them
export interface ProfileInput {
  memberNick?: unknown;
  memberPhone?: unknown;
}

export interface SessionRequest extends Request {
  member: Member;
  //* passwordChangedAt: time in ms, missing if the password was never changed
  session: Session & { member: Member; passwordChangedAt?: number };
}

export interface ExtendedRequest extends Request {
  member: Member;
}
