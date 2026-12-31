import { ClientSession } from "mongoose";
import { stopOnProblems } from "./output.js";
import { Change, Plan, previewOrWrite } from "./plan.js";
import {
  describeProduct,
  describeVariants,
  findColorProblems,
  getColors,
  getVariants,
  loadProducts,
  StoredProduct,
} from "./products.js";

//! Never run this after the switch to the new format: orders then change the stock of
//! the color, and this would overwrite it with old numbers. Delete this command in step 3

//!----- isOutOfDate -----//
const isOutOfDate = (product: StoredProduct): boolean =>
  describeVariants(getColors(product)[0].variants) !==
  describeVariants(getVariants(product));

//!----- findProblems -----//
const findProblems = (product: StoredProduct): Promise<string[]> =>
  findColorProblems(product, [
    { ...getColors(product)[0], variants: getVariants(product) },
  ]);

//!----- toChange -----//
const toChange = (product: StoredProduct): Change => {
  const { source, doc } = product;
  return {
    source,
    operation: {
      updateOne: {
        filter: { _id: doc._id, [source.colors]: { $size: 1 } },
        update: {
          $set: { [`${source.colors}.0.variants`]: getVariants(product) },
        },
      },
    },
  };
};

//!----- describeSync -----//
const describeSync = (product: StoredProduct): string =>
  `${describeProduct(product)}: ` +
  `${describeVariants(getColors(product)[0].variants)} -> ` +
  describeVariants(getVariants(product));

//!----- planSync -----//
const planSync = async (session?: ClientSession): Promise<Plan> => {
  const products = await loadProducts(session);
  const withOneColor = products.filter(
    (product) => getColors(product).length === 1,
  );
  const toSync = withOneColor.filter(isOutOfDate);

  const problems = await Promise.all(toSync.map(findProblems));
  stopOnProblems(problems.flat());

  return {
    changes: toSync.map(toChange),
    details: toSync.map(describeSync),
    summary: [
      `Products with a different stock: ${toSync.length}`,
      `Already the same: ${withOneColor.length - toSync.length}`,
      `Skipped, no color or more than one: ${products.length - withOneColor.length}`,
    ],
  };
};

//!----- syncStock -----//
const syncStock = (write: boolean): Promise<string[]> =>
  previewOrWrite("sync-stock", write, planSync);

export default syncStock;
