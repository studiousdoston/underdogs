import { Schema } from "mongoose";
import { ClothSize } from "../enums/cloth.enum.js";
import { ProductRules } from "../types/product.js";
import { SizeGuideRow, SizeGuideTable } from "../types/sizeGuide.js";

//* A size table, the same for a category and for one product: its schema and reading it

export const MAX_MEASUREMENTS = 8;
const ONE_SIZE: string = ClothSize.ONE_SIZE; // the same value in AccessorySize

const measurementsRule = {
  validator: (names: string[]): boolean =>
    names.length >= 1 && names.length <= MAX_MEASUREMENTS,
  message: `A size table needs 1 to ${MAX_MEASUREMENTS} measurements`,
};

const rowSchema = new Schema<SizeGuideRow>(
  {
    size: { type: String, required: true },
    values: { type: [Number], default: [] }, // null is an empty cell
  },
  { _id: false },
);

//* For the schema of the category tables
export const sizeGuideTableFields = {
  measurements: { type: [String], validate: measurementsRule },
  rows: { type: [rowSchema], default: [] },
};

//* For the own table inside a product
export const sizeGuideTableSchema = new Schema<SizeGuideTable>(
  sizeGuideTableFields,
  { _id: false },
);

//!----- getGuideSizes -----//
//* The rows of a size guide: the sizes that fit the category, in the order of the enum.
//* "One size" is only a row if the category has no other size, like Bags. Products can still use it
export const getGuideSizes = (
  { sizes, getAllowedSizes }: ProductRules,
  category: string,
): string[] => {
  const allowed = getAllowedSizes(category);
  const others = allowed.filter((size) => size !== ONE_SIZE);
  const shown = others.length ? others : allowed;
  return sizes.filter((size) => shown.includes(size));
};

//!----- hasNumber -----//
export const hasNumber = ({ values }: SizeGuideRow): boolean =>
  values.some((value) => value !== null);

//!----- toShownTable -----//
//* For customers: only rows with a number, and only the sizes of getGuideSizes. null if nothing is left
export const toShownTable = (
  table: SizeGuideTable | null | undefined,
  sizes: string[],
): SizeGuideTable | null => {
  const rows = sizes
    .map((size) => table?.rows.find((row) => row.size === size))
    .filter((row) => row !== undefined)
    .filter(hasNumber);
  return table && rows.length
    ? { measurements: table.measurements, rows }
    : null;
};
