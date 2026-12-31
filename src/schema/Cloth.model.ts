import mongoose, { Schema } from "mongoose";
import {
  ClothCategory,
  ClothSize,
  ClothStatus,
} from "../libs/enums/cloth.enum.js";
import { ProductType } from "../libs/enums/like.enum.js";
import { DEFAULT_GENDER, ProductGender } from "../libs/enums/product.enum.js";
import { ClothVariant, Cloth } from "../libs/types/cloth.js";
import { colorsRule, createColorSchema } from "../libs/utils/productColors.js";
import { sizeGuideTableSchema } from "../libs/utils/sizeGuideTable.js";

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

const clothColorSchema = createColorSchema(clothVariantSchema);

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
    clothGender: {
      type: String,
      enum: Object.values(ProductGender),
      default: DEFAULT_GENDER[ProductType.CLOTH],
      required: true,
    },
    clothDescription: {
      type: String,
      required: true,
    },
    //* All photos, sizes and stock of the product
    clothColors: {
      type: [clothColorSchema],
      default: [],
      validate: colorsRule,
    },
    //* Own size table, only if it differs from the one of the category. Only read where it is asked for
    clothSizeGuide: {
      type: sizeGuideTableSchema,
      select: false,
    },
    clothSoldNum: {
      type: Number,
      default: 0,
    },
    //* Only written by ReviewRatingService and the script reviews:count
    clothRating: {
      type: Number,
      default: 0,
    },
    clothReviewCount: {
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
