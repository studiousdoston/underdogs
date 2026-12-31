import { ObjectId } from "mongoose";
import { ProductColor, ProductGender } from "../enums/product.enum.js";
import { Accessory } from "./accessory.js";
import { Cloth } from "./cloth.js";
import { CategorySizeGuide, SizeGuideTable } from "./sizeGuide.js";

export type Product = Cloth | Accessory;

//* Sizes of clothes and accessories, when the product type doesn't matter
export interface SizeStock {
  size: string;
  stock: number;
}

//* One color of a product with its own images and its own sizes with stock
export interface ColorEntry<Variant> {
  color: ProductColor;
  images: string[];
  variants: Variant[];
}

//* What the admin may choose for a product type. sizes: all sizes, in the order they are saved
export interface ProductRules {
  statuses: string[];
  categories: string[];
  sizes: string[];
  getAllowedSizes: (category: string) => string[];
}

//* change: pieces to add or remove, never the new stock
export interface SizeChange {
  size: string;
  change: number;
}

//* photos: an existing path, or "new:0" for the first uploaded file
export interface ColorInput {
  color: ProductColor;
  photos: string[];
  sizes: SizeChange[];
}

//* The checked JSON of the admin product page. undefined: not sent, stays as it is
export interface ProductSaveInput {
  name: string;
  price: number;
  discount?: number;
  category: string;
  gender?: ProductGender;
  description: string;
  status?: string;
  collabId?: string | null; // null removes the collab
  newCollabName?: string;
  colors: ColorInput[];
  sizeGuide?: SizeGuideTable | null; // null removes the own table
}

//* The choices of the admin product page. sizes: in the order they are saved
export interface ProductOptions {
  statuses: string[];
  categories: {
    value: string;
    name: string; // in the size guide texts
    sizes: string[];
    guideSizes: string[]; // the rows of a size guide
  }[];
  sizes: { value: string; name: string }[];
  genders: { value: ProductGender; name: string }[];
  defaultGender: ProductGender;
  colors: { value: ProductColor; name: string }[];
  maxPhotos: number;
  maxMeasurements: number;
}

//* product is null for a new one
export interface ProductPage {
  type: string;
  options: ProductOptions;
  sizeGuides: CategorySizeGuide[]; // the tables of all categories of this type
  product: Product | null;
}

//* What the admin list is showing. undefined: not filtered. The names are the ones in the address
export interface ProductListQuery {
  search?: string;
  category?: string;
  collab?: string; // an id, or "none"
  for?: ProductGender;
  discount?: string;
  status?: string;
  sort: string;
  page: number;
}

//* One row of the admin list, the same for both types
export interface ProductRow {
  _id: ObjectId;
  name: string;
  image: string | null;
  category: string;
  collabId: ObjectId | null;
  gender: ProductGender;
  colors: ProductColor[];
  price: number;
  salePrice: number;
  discount: number;
  stock: number; // all colors and sizes together
  sold: number;
  likes: number;
  status: string;
}

export interface ProductListPage {
  rows: ProductRow[];
  total: number;
  page: number; // the last page if the asked one doesn't exist
  totalPages: number;
}
