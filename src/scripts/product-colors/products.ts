import mongoose, { ClientSession, Model } from "mongoose";
import { ProductType } from "../../libs/enums/like.enum.js";
import { T } from "../../libs/types/common.js";
import { ColorEntry } from "../../libs/types/product.js";
import AccessoryModel from "../../schema/Accessory.model.js";
import ClothModel from "../../schema/Cloth.model.js";

//* Both product types with their field names, so every step is written only once
export interface ProductSource {
  type: ProductType;
  model: Model<any>;
  name: string;
  images: string;
  variants: string;
  colors: string;
}

export interface StoredVariant {
  size: string;
  stock: number;
}

export interface StoredProduct {
  source: ProductSource;
  id: string;
  doc: T; //* exactly as saved, without Mongoose defaults
}

const CLOTHES: ProductSource = {
  type: ProductType.CLOTH,
  model: ClothModel,
  name: "clothName",
  images: "clothImages",
  variants: "clothVariants",
  colors: "clothColors",
};
const ACCESSORIES: ProductSource = {
  type: ProductType.ACCESSORY,
  model: AccessoryModel,
  name: "accessoryName",
  images: "accessoryImages",
  variants: "accessoryVariants",
  colors: "accessoryColors",
};
export const SOURCES = [CLOTHES, ACCESSORIES];

//!----- loadSource -----//
const loadSource = async (
  source: ProductSource,
  session?: ClientSession,
): Promise<StoredProduct[]> => {
  const docs = await source.model.collection
    .find({}, { session, sort: { _id: 1 } })
    .toArray();
  return docs.map((doc) => ({ source, id: String(doc._id), doc }));
};

//!----- loadProducts -----//
//* All products in any status. One after the other: a session can't run two reads at once
export const loadProducts = async (
  session?: ClientSession,
): Promise<StoredProduct[]> => {
  const products: StoredProduct[] = [];
  for (const source of SOURCES)
    products.push(...(await loadSource(source, session)));
  return products;
};

//!----- field readers -----//
export const getImages = ({ source, doc }: StoredProduct): string[] =>
  doc[source.images] ?? [];
export const getVariants = ({ source, doc }: StoredProduct): StoredVariant[] =>
  doc[source.variants] ?? [];
export const getColors = ({
  source,
  doc,
}: StoredProduct): ColorEntry<StoredVariant>[] => doc[source.colors] ?? [];

//!----- describeProduct -----//
export const describeProduct = ({ source, id, doc }: StoredProduct): string =>
  `${source.type} ${id} "${doc[source.name]}"`;

//!----- describeVariants -----//
export const describeVariants = (variants: StoredVariant[]): string =>
  variants.map(({ size, stock }) => `${size}:${stock}`).join(", ") || "no sizes";

//!----- validateColors -----//
//* The schema errors by path, empty when everything is fine
const validateColors = async (
  { model, colors: field }: ProductSource,
  colors: T[],
): Promise<Record<string, Error>> => {
  try {
    await new model({ [field]: colors }).validate();
    return {};
  } catch (err) {
    if (err instanceof mongoose.Error.ValidationError) return err.errors;
    throw err;
  }
};

//!----- findColorProblems -----//
//* Checks a new color list with the rules of the schema. Other fields are ignored
export const findColorProblems = async (
  product: StoredProduct,
  colors: T[],
): Promise<string[]> => {
  const { colors: field } = product.source;
  const errors = await validateColors(product.source, colors);
  return Object.entries(errors)
    .filter(([path]) => path === field || path.startsWith(`${field}.`))
    .map(([, error]) => `${describeProduct(product)}: ${error.message}`);
};
