import { ObjectId } from "mongoose";
import {
  AccessoryCategory,
  AccessorySize,
  AccessoryStatus,
} from "../enums/accessory.enum.js";
import { ProductGender } from "../enums/product.enum.js";
import { ColorEntry } from "./product.js";
import { SizeGuideTable } from "./sizeGuide.js";

export interface Accessory {
  _id: ObjectId;
  collabId?: ObjectId;
  accessoryStatus: AccessoryStatus;
  accessoryName: string;
  accessoryPrice: number;
  accessoryDiscount?: number; // 0-90 %, missing on old products
  accessoryCategory: AccessoryCategory;
  accessoryGender: ProductGender;
  accessoryDescription: string;
  accessoryColors?: ColorEntry<AccessoryVariant>[]; // photos, sizes and stock per color
  accessorySizeGuide?: SizeGuideTable; // own size table, only loaded where it is needed
  accessorySoldNum: number;
  accessoryRating: number; // average of the visible reviews, one decimal; 0 without reviews
  accessoryReviewCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface AccessoryVariant {
  size: AccessorySize;
  stock: number;
}
