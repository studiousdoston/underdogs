import { Schema, model } from "mongoose";
import { MemberStatus, MemberType } from "../libs/enums/member.enum.js";
import { Member } from "../libs/types/member.js";
import { MemberAddress } from "../libs/types/address.js";

//* One saved delivery address; keeps its own _id so it can be edited or deleted
const addressSchema = new Schema<MemberAddress>({
  postalCode: {
    type: String,
    required: true,
    trim: true,
    match: [/^\d{5}$/, "postalCode must be exactly 5 digits"],
  },
  address: {
    type: String,
    required: true,
    trim: true,
    maxlength: [200, "address can be at most 200 characters"],
  },
  addressDetail: {
    type: String,
    trim: true,
    maxlength: [100, "addressDetail can be at most 100 characters"],
  },
  isDefault: {
    type: Boolean,
    default: false,
  },
});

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
    memberAddresses: {
      type: [addressSchema],
      default: [],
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
