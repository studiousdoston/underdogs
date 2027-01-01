import { Model } from "mongoose";
import AccessoryModel from "../../schema/Accessory.model.js";
import ClothModel from "../../schema/Cloth.model.js";
import {
  AccessoryCategory,
  AccessorySize,
  AccessoryStatus,
} from "../enums/accessory.enum.js";
import { ClothCategory, ClothSize, ClothStatus } from "../enums/cloth.enum.js";
import { ProductType } from "../enums/like.enum.js";
import Errors, { HttpCode } from "../Errors.js";
import { ProductRules } from "../types/product.js";
import { getAllowedAccessorySizes } from "./accessorySizeValidator.js";
import { formatCategory } from "./productFormat.js";

//* Everything that differs between the product types. prefix: of the field names, like clothName
export interface ProductSource {
  type: ProductType;
  model: Model<any>;
  prefix: string;
  folder: string;
  names: { single: string; list: string; menu: string }; // menu: the key in menu.ejs
  rules: ProductRules;
}

const CLOTH_SIZES = Object.values(ClothSize);

//* The keys are the :type in the URL
const SOURCES = new Map<string, ProductSource>([
  [
    "cloth",
    {
      type: ProductType.CLOTH,
      model: ClothModel,
      prefix: "cloth",
      folder: "uploads/clothes",
      names: { single: "Cloth", list: "Clothes", menu: "clothes" },
      rules: {
        statuses: Object.values(ClothStatus),
        categories: Object.values(ClothCategory),
        sizes: CLOTH_SIZES,
        getAllowedSizes: () => CLOTH_SIZES,
      },
    },
  ],
  [
    "accessory",
    {
      type: ProductType.ACCESSORY,
      model: AccessoryModel,
      prefix: "accessory",
      folder: "uploads/accessories",
      names: { single: "Accessory", list: "Accessories", menu: "accessories" },
      rules: {
        statuses: Object.values(AccessoryStatus),
        categories: Object.values(AccessoryCategory),
        sizes: Object.values(AccessorySize),
        getAllowedSizes: (category) =>
          getAllowedAccessorySizes(category as AccessoryCategory),
      },
    },
  ],
]);

//* Every :type, in the order of the menu
export const PRODUCT_TYPES = [...SOURCES.keys()];

//!----- getProductSource -----//
export const getProductSource = (type: string): ProductSource => {
  const source = SOURCES.get(type);
  if (!source)
    throw new Errors(HttpCode.NOT_FOUND, "This product type doesn't exist.");
  return source;
};

//!----- findSourceByType -----//
//* By the type saved in the database, like CLOTH
export const findSourceByType = (productType: ProductType): ProductSource =>
  [...SOURCES.values()].find(({ type }) => type === productType)!;

//!----- productPageUrl -----//
//* type: the :type in the URL, or "prefix" of a source
export const productPageUrl = (type: string, id: unknown): string =>
  `/admin/product/${type}/${id}`;

//!----- formatTypeCategory -----//
//* For lists with both types: "Shirts", but "Others (clothes)", because both types have OTHERS
export const formatTypeCategory = (
  productType: ProductType,
  category: string,
): string => {
  const isInAllTypes = [...SOURCES.values()].every(({ rules }) =>
    rules.categories.includes(category),
  );
  const name = formatCategory(category);
  if (!isInAllTypes) return name;
  return `${name} (${findSourceByType(productType).names.list.toLowerCase()})`;
};
