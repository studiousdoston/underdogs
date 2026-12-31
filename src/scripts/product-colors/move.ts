import { ClientSession } from "mongoose";
import { ColorFileEntry, readColorFile } from "./colorFile.js";
import { findColorProblems } from "./colorProblems.js";
import { stopOnProblems } from "../shared/output.js";
import { Change, Plan, previewOrWrite } from "../shared/plan.js";
import {
  describeProduct,
  describeVariants,
  getColors,
  getImages,
  getVariants,
  loadProducts,
  StoredProduct,
} from "../shared/products.js";

type ColorById = Map<string, ColorFileEntry["color"]>;

//!----- toColorEntry -----//
//* The first color of an old product: a copy of its images and variants
const toColorEntry = (product: StoredProduct, colorById: ColorById) => ({
  color: colorById.get(product.id),
  images: getImages(product),
  variants: getVariants(product),
});

//!----- findProblems -----//
const findProblems = async (
  product: StoredProduct,
  colorById: ColorById,
): Promise<string[]> => {
  if (!colorById.get(product.id))
    return [`${describeProduct(product)}: the color is missing in the file`];
  return findColorProblems(product, [toColorEntry(product, colorById)]);
};

//!----- toChange -----//
//* The filter skips a product that got colors meanwhile; the old fields are not touched
const toChange = (product: StoredProduct, colorById: ColorById): Change => {
  const { source, doc } = product;
  return {
    source,
    operation: {
      updateOne: {
        filter: { _id: doc._id, [`${source.colors}.0`]: { $exists: false } },
        update: { $set: { [source.colors]: [toColorEntry(product, colorById)] } },
      },
    },
  };
};

//!----- describeMove -----//
const describeMove = (product: StoredProduct, colorById: ColorById): string =>
  `${describeProduct(product)} -> ${colorById.get(product.id)}, ` +
  `${getImages(product).length} images, ${describeVariants(getVariants(product))}`;

//!----- planMove -----//
const planMove = async (
  colorById: ColorById,
  session?: ClientSession,
): Promise<Plan> => {
  const products = await loadProducts(session);
  const toMove = products.filter((product) => getColors(product).length === 0);

  const problems = await Promise.all(
    toMove.map((product) => findProblems(product, colorById)),
  );
  stopOnProblems(problems.flat());

  return {
    changes: toMove.map((product) => toChange(product, colorById)),
    details: toMove.map((product) => describeMove(product, colorById)),
    summary: [
      `Products to move: ${toMove.length}`,
      `Skipped, already have colors: ${products.length - toMove.length}`,
    ],
  };
};

//!----- moveProducts -----//
const moveProducts = async (write: boolean): Promise<string[]> => {
  const colorById: ColorById = new Map(
    readColorFile().map((entry) => [entry.id, entry.color]),
  );
  return previewOrWrite("move", write, (session) =>
    planMove(colorById, session),
  );
};

export default moveProducts;
