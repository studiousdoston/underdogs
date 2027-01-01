import { Schema, model } from "mongoose";
import { MemberStatus, MemberType } from "../libs/enums/member.enum.js";
import { Member } from "../libs/types/member.js";
import { COUNTRY_CODES } from "../libs/enums/country.enum.js";
import { MemberAddress } from "../libs/types/address.js";

//* One saved delivery address; keeps its own _id so it can be edited or deleted.
//* AddressService checks the rules of each country. No default country here:
//* old addresses have none, and the service returns them as KR
const addressSchema = new Schema<MemberAddress>({
  country: {
    type: String,
    enum: COUNTRY_CODES,
  },
  postalCode: {
    type: String,
    trim: true,
    maxlength: [12, "postalCode can be at most 12 characters"],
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
  city: {
    type: String,
    trim: true,
    maxlength: [100, "city can be at most 100 characters"],
  },
  region: {
    type: String,
    trim: true,
    maxlength: [100, "region can be at most 100 characters"],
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
    //* Missing until the first password change; verifyMember compares it with the session
    memberPasswordChangedAt: {
      type: Date,
      select: false,
    },
    //* When My reviews, My orders and My messages were last seen (NewsService). Missing: never. Never in an answer
    memberReviewsSeenAt: {
      type: Date,
      select: false,
    },
    memberOrdersSeenAt: {
      type: Date,
      select: false,
    },
    memberMessagesSeenAt: {
      type: Date,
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

//* New customers of a day, and the Users list (newest first)
memberSchema.index({ memberType: 1, createdAt: -1 });

const MemberModel = model<Member>("Member", memberSchema);

export default MemberModel;
