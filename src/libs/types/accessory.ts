import { ObjectId } from "mongoose";
import {
  AccessoryCategory,
  AccessorySize,
  AccessoryStatus,
} from "../enums/accessory.enum.js";
import { ColorEntry } from "./product.js";

export interface Accessory {
  _id: ObjectId;
  collabId?: ObjectId;
  accessoryStatus: AccessoryStatus;
  accessoryName: string;
  accessoryPrice: number;
  accessoryDiscount?: number; // 0-90 %, missing on old products
  accessoryCategory: AccessoryCategory;
  accessoryVariants: AccessoryVariant[];
  accessoryDescription: string;
  accessoryImages: string[];
  accessoryColors?: ColorEntry<AccessoryVariant>[]; // new format, missing on old products
  accessorySoldNum: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface AccessoryVariant {
  size: AccessorySize;
  stock: number;
}

export interface AccessoryInput {
  collabId?: ObjectId;
  accessoryStatus?: AccessoryStatus;
  accessoryName: string;
  accessoryPrice: number;
  accessoryDiscount?: number;
  accessoryCategory: AccessoryCategory;
  accessoryVariants: AccessoryVariant[];
  accessoryDescription?: string;
  accessoryImages?: string[];
  accessorySoldNum?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface AccessoryUpdateInput {
  collabId?: ObjectId;
  accessoryStatus?: AccessoryStatus;
  accessoryName?: string;
  accessoryPrice?: number;
  accessoryDiscount?: number;
  accessoryCategory?: AccessoryCategory;
  accessoryVariants?: AccessoryVariant[];
  accessoryDescription?: string;
  accessoryImages?: string[];
  accessorySoldNum?: number;
  createdAt?: Date;
  updatedAt?: Date;
}
