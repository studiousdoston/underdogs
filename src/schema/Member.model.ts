import { Schema, model } from "mongoose";
import { MemberStatus, MemberType } from "../libs/enums/member.enum.js";
import { Member } from "../libs/types/member.js";

const memberSchema = new Schema(
  {
    memberType: {
      type: String,
      enum: Object.values(MemberType), // MemberType,
      default: MemberType.USER,
    },
    memberStatus: {
      type: String,
      enum: Object.values(MemberStatus),
      default: MemberStatus.ACTIVE,
    },
    memberNick: {
      type: String,
      required: true,
      unique: true,
    },
    memberPhone: {
      type: String,
      index: { unique: true, sparse: true },
    },
    memberPassword: {
      type: String,
      required: true,
      select: false,
    },
    memberEmail: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    memberAddress: {
      type: String,
    },
    memberDescription: {
      type: String,
    },
    memberImage: {
      type: String,
    },
    memberPoints: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    collection: "members",
  },
);

const MemberModel = model<Member>("Member", memberSchema);

export default MemberModel;
