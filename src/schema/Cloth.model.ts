import mongoose, { Schema } from "mongoose";
import {
  ClothCategory,
  ClothSize,
  ClothStatus,
} from "../libs/enums/cloth.enum.js";
import { ClothVariant, Cloth } from "../libs/types/cloth.js";

const clothVariantSchema = new Schema<ClothVariant>(
  {
    size: {
      type: String,
      enum: Object.values(ClothSize),
      required: true,
    },
    stock: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
  },
  { _id: false },
);

const clothSchema = new Schema<Cloth>(
  {
    collabId: {
      type: Schema.Types.ObjectId,
      ref: "Collab",
      required: false,
    },
    clothStatus: {
      type: String,
      enum: Object.values(ClothStatus),
      default: ClothStatus.ACTIVE,
      required: true,
    },
    clothName: {
      type: String,
      required: true,
      trim: true,
    },
    clothPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    clothDiscount: {
      type: Number,
      min: 0,
      max: 90,
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: "clothDiscount must be a whole number",
      },
    },
    clothCategory: {
      type: String,
      enum: Object.values(ClothCategory),
      required: true,
    },
    clothVariants: {
      type: [clothVariantSchema],
      required: true,
      default: [],
    },
    clothDescription: {
      type: String,
      required: true,
    },
    clothImages: {
      type: [String],
      required: true,
      default: [],
    },
    clothSoldNum: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    collection: "clothes",
  },
);

const ClothModel = mongoose.model<Cloth>("Cloth", clothSchema);

export default ClothModel;
