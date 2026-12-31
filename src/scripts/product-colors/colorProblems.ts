import mongoose from "mongoose";
import { T } from "../../libs/types/common.js";
import {
  describeProduct,
  ProductSource,
  StoredProduct,
} from "../shared/products.js";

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
