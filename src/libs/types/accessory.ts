import { ObjectId } from "mongoose";
import {
  AccessoryCategory,
  AccessorySize,
  AccessoryStatus,
} from "../enums/accessory.enum.js";

export interface Accessory {
  _id: ObjectId;
  collabId: ObjectId;
  accessoryStatus: AccessoryStatus; // enum;
  accessoryName: string;
  accessoryPrice: number;
  accessoryCategory: AccessoryCategory; //enum
  accessoryVariants: AccessoryVariant[]; // [{size: enum, stock: int}]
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
