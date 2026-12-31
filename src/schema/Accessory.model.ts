import mongoose, { Schema } from "mongoose";
import {
  AccessoryCategory,
  AccessorySize,
  AccessoryStatus,
} from "../libs/enums/accessory.enum.js";
import { ProductType } from "../libs/enums/like.enum.js";
import { DEFAULT_GENDER, ProductGender } from "../libs/enums/product.enum.js";
import { Accessory, AccessoryVariant } from "../libs/types/accessory.js";
import { colorsRule, createColorSchema } from "../libs/utils/productColors.js";
import { sizeGuideTableSchema } from "../libs/utils/sizeGuideTable.js";

const accessoryVariantSchema = new Schema<AccessoryVariant>(
  {
    size: {
      type: String,
      enum: Object.values(AccessorySize),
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

const accessoryColorSchema = createColorSchema(accessoryVariantSchema);

const accessorySchema = new Schema<Accessory>(
  {
    collabId: {
      type: Schema.Types.ObjectId,
      ref: "Collab",
      required: false,
    },
    accessoryStatus: {
      type: String,
      enum: Object.values(AccessoryStatus),
      default: AccessoryStatus.ACTIVE,
      required: true,
    },
    accessoryName: {
      type: String,
      required: true,
      trim: true,
    },
    accessoryPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    accessoryDiscount: {
      type: Number,
      min: 0,
      max: 90,
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: "accessoryDiscount must be a whole number",
      },
    },
    accessoryCategory: {
      type: String,
      enum: Object.values(AccessoryCategory),
      required: true,
    },
    accessoryGender: {
      type: String,
      enum: Object.values(ProductGender),
      default: DEFAULT_GENDER[ProductType.ACCESSORY],
      required: true,
    },
    accessoryDescription: {
      type: String,
      required: true,
    },
    //* All photos, sizes and stock of the product
    accessoryColors: {
      type: [accessoryColorSchema],
      default: [],
      validate: colorsRule,
    },
    //* Own size table, only if it differs from the one of the category. Only read where it is asked for
    accessorySizeGuide: {
      type: sizeGuideTableSchema,
      select: false,
    },
    accessorySoldNum: {
      type: Number,
      default: 0,
    },
    //* Only written by ReviewRatingService and the script reviews:count
    accessoryRating: {
      type: Number,
      default: 0,
    },
    accessoryReviewCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    collection: "accessories",
  },
);

const AccessoryModel = mongoose.model<Accessory>("Accessory", accessorySchema);

export default AccessoryModel;
