import { ObjectId } from "mongoose";
import { ClothCategory, ClothSize, ClothStatus } from "../enums/cloth.enum.js";
import { ProductGender } from "../enums/product.enum.js";
import { ColorEntry } from "./product.js";
import { SizeGuideTable } from "./sizeGuide.js";

export interface Cloth {
  _id: ObjectId;
  collabId?: ObjectId;
  clothStatus: ClothStatus;
  clothName: string;
  clothPrice: number;
  clothDiscount?: number; // 0-90 %, missing on old products
  clothCategory: ClothCategory;
  clothGender: ProductGender;
  clothDescription: string;
  clothColors?: ColorEntry<ClothVariant>[]; // photos, sizes and stock per color
  clothSizeGuide?: SizeGuideTable; // own size table, only loaded where it is needed
  clothSoldNum: number;
  clothRating: number; // average of the visible reviews, one decimal; 0 without reviews
  clothReviewCount: number;
  createdAt: Date;
  updatedAt: Date;
}
export interface ClothVariant {
  size: ClothSize;
  stock: number;
}
