import { Schema } from "mongoose";
import { ProductColor } from "../enums/product.enum.js";
import { ColorEntry, Product, SizeStock } from "../types/product.js";

//* Shared by clothes and accessories: reading the colors, one color entry and its rules

export const MAX_COLOR_IMAGES = 5;
export const COLORS = Object.values(ProductColor);

//!----- getColors -----//
//* The colors of a product of either type; empty if it has none yet
export const getColors = (product: Product): ColorEntry<SizeStock>[] =>
  ("clothName" in product ? product.clothColors : product.accessoryColors) ?? [];

//!----- hasNoRepeats -----//
export const hasNoRepeats = (values: string[]): boolean =>
  new Set(values).size === values.length;

const imagesRule = {
  validator: (images: string[]): boolean => images.length <= MAX_COLOR_IMAGES,
  message: `A color can have at most ${MAX_COLOR_IMAGES} images`,
};

const sizesRule = {
  validator: (variants: { size: string }[]): boolean =>
    hasNoRepeats(variants.map((variant) => variant.size)),
  message: "A color can have each size only once",
};

//* For the color list of the product itself
export const colorsRule = {
  validator: (colors: { color: string }[]): boolean =>
    hasNoRepeats(colors.map((entry) => entry.color)),
  message: "A product can have each color only once",
};

//!----- createColorSchema -----//
//* variantSchema: the size and stock schema of the product type
export const createColorSchema = (variantSchema: Schema<any>) =>
  new Schema(
    {
      color: {
        type: String,
        enum: {
          values: COLORS,
          message: `{VALUE} is not a color. Use one of: ${COLORS.join(", ")}`,
        },
        required: true,
      },
      images: {
        type: [String],
        default: [],
        validate: imagesRule,
      },
      variants: {
        type: [variantSchema],
        default: [],
        validate: sizesRule,
      },
    },
    { _id: false },
  );
