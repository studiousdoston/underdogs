import mongoose, { Schema } from "mongoose";
import { ProductType } from "../libs/enums/like.enum.js";
import { Like } from "../libs/types/like.js";

const likeSchema = new Schema<Like>(
  {
    memberId: {
      type: Schema.Types.ObjectId,
      ref: "Member",
      required: true,
    },
    productId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    productType: {
      type: String,
      enum: Object.values(ProductType),
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: "likes",
  },
);

likeSchema.index({ memberId: 1, productId: 1 }, { unique: true });

const LikeModel = mongoose.model<Like>("Like", likeSchema);

export default LikeModel;
