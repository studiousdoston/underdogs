import Errors, { HttpCode } from "../Errors.js";
import { SizeGuideField, SizeGuideRow, SizeGuideTable } from "../types/sizeGuide.js";
import { badRequest, isRecord, toList } from "./inputChecks.js";
import { isFilledText } from "./memberRules.js";
import { hasNoRepeats } from "./productColors.js";
import { formatSize } from "./productFormat.js";
import { hasNumber, MAX_MEASUREMENTS } from "./sizeGuideTable.js";

//* Checks a size table from the admin, of a category or of one product. Every message is shown as it is

const MAX_NAME = 40;
const BROKEN = "The size guide is not complete. Please reload the page.";

//* A 400 that also tells the editor which field is wrong
class SizeGuideFieldError extends Errors {
  public sizeGuideField: SizeGuideField;

  constructor(message: string, field: SizeGuideField) {
    super(HttpCode.BAD_REQUEST, message);
    this.sizeGuideField = field;
  }
}

//!----- toSizeGuideTable -----//
//* sizes: the ones that fit the category. The result has one row for each of them, in this order
export const toSizeGuideTable = (
  raw: unknown,
  sizes: string[],
): SizeGuideTable => {
  if (!isRecord(raw)) throw badRequest(BROKEN);
  const measurements = toMeasurements(raw.measurements);
  const sentRows = toList(raw.rows).map((row) =>
    toRow(row.size, row.values, measurements, sizes),
  );
  if (!hasNoRepeats(sentRows.map(({ size }) => size))) throw badRequest(BROKEN);
  if (!sentRows.some(hasNumber))
    throw badRequest("Please enter at least one number in the size guide.");

  const emptyValues = measurements.map(() => null);
  const rows = sizes.map(
    (size) =>
      sentRows.find((row) => row.size === size) ?? { size, values: emptyValues },
  );
  return { measurements, rows };
};

//!----- toMeasurements -----//
const toMeasurements = (value: unknown): string[] => {
  if (!Array.isArray(value) || !value.length)
    throw badRequest("Please add at least one measurement.");
  if (value.length > MAX_MEASUREMENTS)
    throw badRequest(`At most ${MAX_MEASUREMENTS} measurements are allowed.`);

  const names = value.map(toName);
  const repeated = names.findIndex(
    (name, index) => names.findIndex((other) => isSameName(other, name)) !== index,
  );
  if (repeated !== -1)
    throw new SizeGuideFieldError(
      `The measurement ${names[repeated]} is in the table twice.`,
      { measurement: repeated },
    );
  return names;
};

//!----- isSameName -----//
const isSameName = (a: string, b: string): boolean =>
  a.toLowerCase() === b.toLowerCase();

//!----- toName -----//
const toName = (value: unknown, measurement: number): string => {
  if (!isFilledText(value))
    throw new SizeGuideFieldError("Please enter a name for every measurement.", {
      measurement,
    });
  const name = value.trim();
  if (name.length > MAX_NAME)
    throw new SizeGuideFieldError(
      `The name of a measurement can have at most ${MAX_NAME} characters.`,
      { measurement },
    );
  return name;
};

//!----- toRow -----//
const toRow = (
  size: unknown,
  values: unknown,
  measurements: string[],
  sizes: string[],
): SizeGuideRow => {
  if (typeof size !== "string") throw badRequest(BROKEN);
  if (!sizes.includes(size))
    throw badRequest(
      `Size guide: this category has no row for ${formatSize(size)}. Please reload the page.`,
    );
  if (!Array.isArray(values) || values.length !== measurements.length)
    throw badRequest(BROKEN);

  return {
    size,
    values: values.map((value, index) =>
      toCentimeters(value, measurements[index], { measurement: index, size }),
    ),
  };
};

//!----- describeCell -----//
//* "Size L, chest width"; "One size, width" for a category with one size
const describeCell = (size: string, name: string): string => {
  const sizeName = formatSize(size);
  const start = sizeName === size ? `Size ${size}` : sizeName;
  return `${start}, ${name.charAt(0).toLowerCase()}${name.slice(1)}`;
};

//!----- toCentimeters -----//
const toCentimeters = (
  value: unknown,
  name: string,
  field: Required<SizeGuideField>,
): number | null => {
  if (value === null) return null;
  const isValid =
    typeof value === "number" &&
    Number.isFinite(value) &&
    value > 0 &&
    Number(value.toFixed(1)) === value;
  if (!isValid)
    throw new SizeGuideFieldError(
      `${describeCell(field.size, name)}: please enter a number above 0 with at most one decimal, like 52.5.`,
      field,
    );
  return value;
};
