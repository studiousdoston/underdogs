import { ProductColor } from "../enums/product.enum.js";
import { Accessory } from "./accessory.js";
import { Cloth } from "./cloth.js";

export type Product = Cloth | Accessory;

//* One color of a product with its own images and its own sizes with stock
export interface ColorEntry<Variant> {
  color: ProductColor;
  images: string[];
  variants: Variant[];
}
