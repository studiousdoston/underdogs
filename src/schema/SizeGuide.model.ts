import mongoose, { Schema } from "mongoose";
import { ProductType } from "../libs/enums/like.enum.js";
import { ProductGender } from "../libs/enums/product.enum.js";
import { SizeGuide } from "../libs/types/sizeGuide.js";
import { sizeGuideTableFields } from "../libs/utils/sizeGuideTable.js";

//* The size tables of the categories. The own table of a product is saved in the product
const sizeGuideSchema = new Schema<SizeGuide>(
  {
    productType: {
      type: String,
      enum: Object.values(ProductType),
      required: true,
    },
    category: {
      type: String,
      required: true,
    },
    gender: {
      type: String,
      enum: Object.values(ProductGender),
      required: true,
    },
    ...sizeGuideTableFields,
  },
  {
    timestamps: true,
    collection: "sizeGuides",
  },
);

//* One table per product type, category and "for"
sizeGuideSchema.index(
  { productType: 1, category: 1, gender: 1 },
  { unique: true },
);

const SizeGuideModel = mongoose.model<SizeGuide>("SizeGuide", sizeGuideSchema);

export default SizeGuideModel;
