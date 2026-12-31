import { ObjectId } from "mongoose";
import { ClothCategory, ClothSize, ClothStatus } from "../enums/cloth.enum.js";
import { ColorEntry } from "./product.js";

export interface Cloth {
  _id: ObjectId;
  collabId?: ObjectId;
  clothStatus: ClothStatus;
  clothName: string;
  clothPrice: number;
  clothDiscount?: number; // 0-90 %, missing on old products
  clothCategory: ClothCategory;
  clothVariants: ClothVariant[]; // [{size: enum, stock: int}]
  clothDescription: string;
  clothImages: string[];
  clothColors?: ColorEntry<ClothVariant>[]; // new format, missing on old products
  clothSoldNum: number;
  createdAt: Date;
  updatedAt: Date;
}
export interface ClothVariant {
  size: ClothSize;
  stock: number;
}

export interface ClothInput {
  collabId?: ObjectId;
  clothStatus?: ClothStatus;
  clothName: string;
  clothPrice: number;
  clothDiscount?: number;
  clothCategory: ClothCategory;
  clothVariants: ClothVariant[]; // [{size: enum, stock: int}]
  clothDescription?: string;
  clothImages?: string[];
  clothSoldNum?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ClothUpdateInput {
  collabId?: ObjectId;
  clothStatus?: ClothStatus;
  clothName?: string;
  clothPrice?: number;
  clothDiscount?: number;
  clothCategory?: ClothCategory;
  clothVariants?: ClothVariant[]; // [{size: enum, stock: int}]
  clothDescription?: string;
  clothImages?: string[];
  clothSoldNum?: number;
  createdAt?: Date;
  updatedAt?: Date;
}
