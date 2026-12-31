import mongoose, { Schema } from "mongoose";
import { ProductType } from "../libs/enums/like.enum.js";
import { ItemSize } from "../libs/enums/order.enum.js";
import { Review, ReviewReply } from "../libs/types/review.js";
import { COLORS } from "../libs/utils/productColors.js";
import {
  MAX_REPLY_TEXT,
  MAX_REVIEW_PHOTOS,
  MAX_REVIEW_TEXT,
  REVIEW_HEIGHT,
  REVIEW_RATING,
  REVIEW_WEIGHT,
} from "../libs/utils/reviewInput.js";

const reviewReplySchema = new Schema<ReviewReply>(
  {
    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: MAX_REPLY_TEXT,
    },
    repliedAt: { type: Date, required: true },
  },
  { _id: false },
);

const reviewSchema = new Schema<Review>(
  {
    //* Stays when the account is deleted; without a member the name is "Former customer"
    memberId: {
      type: Schema.Types.ObjectId,
      ref: "Member",
      required: true,
    },
    productId: {
      type: Schema.Types.ObjectId, //* cloth or accessory, see productType
      required: true,
    },
    productType: {
      type: String,
      enum: Object.values(ProductType),
      required: true,
    },
    reviewRating: {
      type: Number,
      required: true,
      ...REVIEW_RATING,
      validate: Number.isInteger,
    },
    reviewText: {
      type: String,
      trim: true,
      maxlength: MAX_REVIEW_TEXT,
    },
    reviewPhotos: {
      type: [String],
      default: [],
      validate: (photos: string[]) => photos.length <= MAX_REVIEW_PHOTOS,
    },
    reviewHeight: { type: Number, ...REVIEW_HEIGHT },
    reviewWeight: { type: Number, ...REVIEW_WEIGHT },
    //* Color and size are copied from the order item. Items from before the colors have no color
    reviewColor: { type: String, enum: COLORS },
    reviewSize: {
      type: String,
      enum: Object.values(ItemSize),
      required: true,
    },
    //* For the admin: a hidden review counts nowhere
    isHidden: { type: Boolean, default: false, required: true },
    reviewReply: { type: reviewReplySchema },
  },
  {
    timestamps: true,
    collection: "reviews",
  },
);

//* One review per member and product
reviewSchema.index({ memberId: 1, productId: 1 }, { unique: true });
//* The list of a product, newest first
reviewSchema.index({ productId: 1, isHidden: 1, createdAt: -1, _id: -1 });

//* News of a member: is there a reply after a date
reviewSchema.index({ memberId: 1, "reviewReply.repliedAt": 1 });

const ReviewModel = mongoose.model<Review>("Review", reviewSchema);

export default ReviewModel;
