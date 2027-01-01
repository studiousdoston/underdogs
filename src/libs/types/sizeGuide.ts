import { ObjectId } from "mongoose";
import { ProductType } from "../enums/like.enum.js";
import { ProductGender } from "../enums/product.enum.js";

//* values: in cm, in the order of the measurements; null is an empty cell
export interface SizeGuideRow {
  size: string;
  values: (number | null)[];
}

//* One size table: of a category, or the own one of a product
export interface SizeGuideTable {
  measurements: string[];
  rows: SizeGuideRow[];
}

//* A wrong field in the editor. measurement: its place in the list; without a size it is the name
export interface SizeGuideField {
  measurement: number;
  size?: string;
}

//* The saved table of a category
export interface SizeGuide extends SizeGuideTable {
  _id: ObjectId;
  productType: ProductType;
  category: string;
  gender: ProductGender;
  createdAt: Date;
  updatedAt: Date;
}

export type CategorySizeGuide = SizeGuideTable &
  Pick<SizeGuide, "_id" | "category" | "gender">;

//* Which table: type is the one in the URL, "cloth" or "accessory"
export interface SizeGuidePlace {
  type: string;
  category: string;
  gender: ProductGender;
}

//* The choices on the left side of the admin page
export interface SizeGuideGroup {
  type: string;
  name: string;
  categories: { value: string; name: string; count: number }[];
}

export interface SizeGuidePage {
  groups: SizeGuideGroup[];
  genders: { value: ProductGender; name: string; hasTable: boolean }[];
  place: SizeGuidePlace;
  categoryName: string;
  label: string; // "Shirts, Men"
  sizes: { value: string; name: string }[];
  maxMeasurements: number;
  guide: CategorySizeGuide | null;
}

//* What the storefront gets
export interface TitledSizeGuide extends SizeGuideTable {
  title: string; // "Shirts for men"
}

//* For one product
export interface ProductSizeGuide extends TitledSizeGuide {
  isOwn: boolean;
}

//* In the list of all category tables
export type ShownSizeGuide = SizeGuidePlace & TitledSizeGuide;
