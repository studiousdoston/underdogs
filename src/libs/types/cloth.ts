import { ObjectId } from "mongoose";
import { ClothCategory, ClothSize, ClothStatus } from "../enums/cloth.enum.js";

export interface Accessory {
  _id: ObjectId;
  collabId: ObjectId;
  clothStatus: ClothStatus; // enum;
  clothName: string;
  clothSize: ClothSize;
  clothPrice: number;
  clothCategory: ClothCategory; //enum
  clothVariants: ClothVariant[]; // [{size: enum, stock: int}]
  clothDescription: string;
  clothImages: string[];
  clothSoldNum: number;
  createdAt: Date;
  updatedAt: Date;
}
export interface ClothVariant {
  size: ClothSize;
  stock: number;
}
