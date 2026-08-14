import { ObjectId } from "mongoose";
import {
  AccessoryCategory,
  AccessorySize,
  AccessoryStatus,
} from "../enums/accessory.enum.js";

export interface Accessory {
  _id: ObjectId;
  collabId?: ObjectId;
  accessoryStatus: AccessoryStatus;
  accessoryName: string;
  accessoryPrice: number;
  accessoryCategory: AccessoryCategory;
  accessoryVariants: AccessoryVariant[];
  accessoryDescription: string;
  accessoryImages: string[];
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
  accessoryCategory?: AccessoryCategory;
  accessoryVariants?: AccessoryVariant[];
  accessoryDescription?: string;
  accessoryImages?: string[];
  accessorySoldNum?: number;
  createdAt?: Date;
  updatedAt?: Date;
}
