import { ProductType } from "./like.enum.js";

export enum ProductColor {
  BLACK = "BLACK",
  WHITE = "WHITE",
  GREY = "GREY",
  NAVY = "NAVY",
  BLUE = "BLUE",
  GREEN = "GREEN",
  RED = "RED",
  BEIGE = "BEIGE",
  BROWN = "BROWN",
  PINK = "PINK",
  PURPLE = "PURPLE",
  YELLOW = "YELLOW",
  ORANGE = "ORANGE",
  MULTI = "MULTI", //* prints with many colors
}

//* Who a product is for
export enum ProductGender {
  MEN = "MEN",
  WOMEN = "WOMEN",
  UNISEX = "UNISEX",
}

//* For new products, and in the admin lists for a product without the field
export const DEFAULT_GENDER: Record<ProductType, ProductGender> = {
  [ProductType.CLOTH]: ProductGender.MEN,
  [ProductType.ACCESSORY]: ProductGender.UNISEX,
};
