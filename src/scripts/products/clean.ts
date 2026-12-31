import { ClientSession } from "mongoose";
import { ProductType } from "../../libs/enums/like.enum.js";
import { stopOnProblems } from "../shared/output.js";
import { Change, Plan, previewOrWrite } from "../shared/plan.js";
import {
  describeProduct,
  getColors,
  loadProducts,
  StoredProduct,
} from "../shared/products.js";

//* From before the colors. Nothing else in the project uses these fields
const OLD_FIELDS: Record<ProductType, string[]> = {
  [ProductType.CLOTH]: ["clothImages", "clothVariants"],
  [ProductType.ACCESSORY]: ["accessoryImages", "accessoryVariants"],
};

//!----- findOldFields -----//
const findOldFields = ({ source, doc }: StoredProduct): string[] =>
  OLD_FIELDS[source.type].filter((field) => field in doc);

//!----- stopWithoutColors -----//
//* The old fields could be the only photos and stock of such a product
const stopWithoutColors = (products: StoredProduct[]): void =>
  stopOnProblems(
    products
      .filter((product) => getColors(product).length === 0)
      .map((product) => `${describeProduct(product)}: has no colors`),
  );

//!----- toChange -----//
const toChange = (product: StoredProduct): Change => ({
  source: product.source,
  operation: {
    updateOne: {
      filter: { _id: product.doc._id },
      update: {
        $unset: Object.fromEntries(
          findOldFields(product).map((field) => [field, ""]),
        ),
      },
    },
  },
});

//!----- planClean -----//
const planClean = async (session?: ClientSession): Promise<Plan> => {
  const products = await loadProducts(session);
  stopWithoutColors(products);
  const toClean = products.filter(
    (product) => findOldFields(product).length > 0,
  );

  return {
    changes: toClean.map(toChange),
    details: toClean.map(
      (product) =>
        `${describeProduct(product)}: remove ${findOldFields(product).join(", ")}`,
    ),
    summary: [
      `Products to clean: ${toClean.length}`,
      `Skipped, already clean: ${products.length - toClean.length}`,
    ],
  };
};

//!----- cleanProducts -----//
const cleanProducts = (write: boolean): Promise<string[]> =>
  previewOrWrite("clean", write, planClean);

export default cleanProducts;
