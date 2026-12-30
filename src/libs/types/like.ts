import { ObjectId } from "mongoose";
import { ProductType } from "../enums/like.enum.js";

export interface Like {
  _id: ObjectId;
  memberId: ObjectId;
  productId: ObjectId;
  productType: ProductType;
  createdAt: Date;
}

export interface LikeStatus {
  productId: string;
  liked: boolean;
}
