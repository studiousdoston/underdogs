import { ClientSession } from "mongoose";
import { DEFAULT_GENDER } from "../libs/enums/product.enum.js";
import { Change, Plan, previewOrWrite } from "./shared/plan.js";
import {
  describeProduct,
  loadProducts,
  StoredProduct,
} from "./shared/products.js";
import { runScript } from "./shared/run.js";

//* npm run gender:set                           (only prints)
//* npm run gender:set -- --write

//!----- hasGender -----//
const hasGender = ({ source, doc }: StoredProduct): boolean =>
  source.gender in doc;

//!----- toChange -----//
//* Only the new field. The filter skips a product that got it meanwhile
const toChange = ({ source, doc }: StoredProduct): Change => ({
  source,
  operation: {
    updateOne: {
      filter: { _id: doc._id, [source.gender]: { $exists: false } },
      update: { $set: { [source.gender]: DEFAULT_GENDER[source.type] } },
    },
  },
});

//!----- planSet -----//
const planSet = async (session?: ClientSession): Promise<Plan> => {
  const products = await loadProducts(session);
  const toSet = products.filter((product) => !hasGender(product));

  return {
    changes: toSet.map(toChange),
    details: toSet.map(
      (product) =>
        `${describeProduct(product)} -> ${DEFAULT_GENDER[product.source.type]}`,
    ),
    summary: [
      `Products to set: ${toSet.length}`,
      `Skipped, already have the field: ${products.length - toSet.length}`,
    ],
  };
};

runScript({
  set: { run: ({ write }) => previewOrWrite("gender", write, planSet) },
});
