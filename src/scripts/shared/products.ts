import { ClientSession, Model } from "mongoose";
import { ProductType } from "../../libs/enums/like.enum.js";
import { T } from "../../libs/types/common.js";
import { ColorEntry, SizeStock } from "../../libs/types/product.js";
import AccessoryModel from "../../schema/Accessory.model.js";
import ClothModel from "../../schema/Cloth.model.js";

//* Both product types with their field names, so every step is written only once
export interface ProductSource {
  type: ProductType;
  model: Model<any>;
  name: string;
  colors: string;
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
  colors: "clothColors",
};
const ACCESSORIES: ProductSource = {
  type: ProductType.ACCESSORY,
  model: AccessoryModel,
  name: "accessoryName",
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

//!----- getColors -----//
export const getColors = ({
  source,
  doc,
}: StoredProduct): ColorEntry<SizeStock>[] => doc[source.colors] ?? [];

//!----- describeProduct -----//
export const describeProduct = ({ source, id, doc }: StoredProduct): string =>
  `${source.type} ${id} "${doc[source.name]}"`;
