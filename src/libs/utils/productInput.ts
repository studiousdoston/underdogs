import { ProductColor, ProductGender } from "../enums/product.enum.js";
import Errors, { HttpCode } from "../Errors.js";
import { T } from "../types/common.js";
import {
  ColorInput,
  ProductRules,
  ProductSaveInput,
  SizeChange,
} from "../types/product.js";
import { isFilledText } from "./memberRules.js";
import { isObjectIdText } from "./objectId.js";
import { COLORS, hasNoRepeats, MAX_COLOR_IMAGES } from "./productColors.js";
import { formatColor, formatSize } from "./productFormat.js";

//* Checks the JSON of the admin product page. Every message is shown to the admin as it is

const MAX_DISCOUNT = 90;

//!----- toProductInput -----//
//* Returns only the known fields. A discount, status, gender or collab that wasn't sent stays undefined
export const toProductInput = (
  json: unknown,
  rules: ProductRules,
): ProductSaveInput => {
  const raw = parseProduct(json);
  const category = toChoice(raw.category, rules.categories, "category");

  return {
    name: toText(raw.name, "name"),
    price: toPrice(raw.price),
    discount: toDiscount(raw.discount),
    category,
    gender: toGender(raw.gender),
    description: toText(raw.description, "description"),
    status:
      raw.status === undefined
        ? undefined
        : toChoice(raw.status, rules.statuses, "status"),
    ...toCollab(raw),
    colors: toColors(raw.colors, category, rules),
  };
};

//!----- badRequest -----//
const badRequest = (message: string): Errors =>
  new Errors(HttpCode.BAD_REQUEST, message);

//!----- parseProduct -----//
const parseProduct = (json: unknown): T => {
  try {
    const raw = JSON.parse(String(json));
    if (isRecord(raw)) return raw;
  } catch {
    //* not JSON: same answer as below
  }
  throw badRequest("The product data is missing. Please reload the page.");
};

//!----- isRecord -----//
const isRecord = (value: unknown): value is T =>
  typeof value === "object" && value !== null && !Array.isArray(value);

//!----- toList -----//
//* Anything that isn't a list of objects counts as empty
const toList = (value: unknown): T[] =>
  Array.isArray(value) && value.every(isRecord) ? value : [];

//!----- toText -----//
const toText = (value: unknown, field: string): string => {
  if (!isFilledText(value)) throw badRequest(`Please enter a ${field}.`);
  return value.trim();
};

//!----- toChoice -----//
const toChoice = (value: unknown, choices: string[], field: string): string => {
  if (typeof value !== "string" || !choices.includes(value))
    throw badRequest(`Please choose a ${field}.`);
  return value;
};

//!----- toGender -----//
const toGender = (value: unknown): ProductGender | undefined => {
  if (value === undefined) return undefined;
  if (!Object.values(ProductGender).includes(value as ProductGender))
    throw badRequest("Please choose Men, Women or Unisex.");
  return value as ProductGender;
};

//!----- toPrice -----//
const toPrice = (value: unknown): number => {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0)
    throw badRequest("Please enter a price of 0 or more.");
  return value;
};

//!----- toDiscount -----//
const toDiscount = (value: unknown): number | undefined => {
  if (value === undefined) return undefined;
  const isValid =
    Number.isInteger(value) &&
    (value as number) >= 0 &&
    (value as number) <= MAX_DISCOUNT;
  if (!isValid)
    throw badRequest(`Discount must be a whole number from 0 to ${MAX_DISCOUNT}.`);
  return value as number;
};

//!----- toCollab -----//
//* A new name wins. An empty collabId (null or "") removes the collab
const toCollab = ({
  collabId,
  newCollabName,
}: T): Pick<ProductSaveInput, "collabId" | "newCollabName"> => {
  if (isFilledText(newCollabName))
    return { newCollabName: newCollabName.trim() };
  if (collabId === undefined) return {};
  if (collabId === null || collabId === "") return { collabId: null };
  if (!isObjectIdText(collabId)) throw badRequest("Please choose a collab.");
  return { collabId };
};

//!----- toColors -----//
const toColors = (
  value: unknown,
  category: string,
  rules: ProductRules,
): ColorInput[] => {
  const colors = toList(value).map((raw) => toColor(raw, category, rules));
  if (!colors.length) throw badRequest("Please add at least one color.");

  assertNoRepeats(colors.map(({ color }) => formatColor(color)));
  return colors;
};

//!----- toColor -----//
const toColor = (raw: T, category: string, rules: ProductRules): ColorInput => {
  const color = toChoice(raw.color, COLORS, "color") as ProductColor;
  const name = formatColor(color);
  return {
    color,
    photos: toPhotos(raw.photos, name),
    sizes: toSizes(raw.sizes, name, category, rules),
  };
};

//!----- toPhotos -----//
const toPhotos = (value: unknown, colorName: string): string[] => {
  const photos = Array.isArray(value) ? value.filter(isFilledText) : [];
  if (!Array.isArray(value) || !photos.length || photos.length < value.length)
    throw badRequest(`${colorName}: please add at least one photo.`);
  if (photos.length > MAX_COLOR_IMAGES)
    throw badRequest(`${colorName}: at most ${MAX_COLOR_IMAGES} photos are allowed.`);
  return photos;
};

//!----- toSizes -----//
//* In the order of the enum, whatever order was sent
const toSizes = (
  value: unknown,
  colorName: string,
  category: string,
  rules: ProductRules,
): SizeChange[] => {
  const allowed = rules.getAllowedSizes(category);
  const sizes = toList(value).map((raw) => toSize(raw, colorName, category, allowed));
  if (!sizes.length) throw badRequest(`${colorName}: please add at least one size.`);

  assertNoRepeats(sizes.map(({ size }) => `${colorName} ${formatSize(size)}`));
  return sizes.sort(
    (a, b) => rules.sizes.indexOf(a.size) - rules.sizes.indexOf(b.size),
  );
};

//!----- toSize -----//
const toSize = (
  { size, change }: T,
  colorName: string,
  category: string,
  allowed: string[],
): SizeChange => {
  if (!isFilledText(size)) throw badRequest(`${colorName}: please choose a size.`);

  const label = `${colorName} ${formatSize(size)}`;
  if (!allowed.includes(size))
    throw badRequest(`${label}: this size doesn't fit the category ${category}.`);
  if (!Number.isSafeInteger(change))
    throw badRequest(`${label}: the stock change must be a whole number.`);
  return { size, change };
};

//!----- assertNoRepeats -----//
//* names: as the admin reads them, like "Black" or "Black M"
const assertNoRepeats = (names: string[]): void => {
  if (hasNoRepeats(names)) return;
  const repeated = names.find((name, index) => names.indexOf(name) !== index);
  throw badRequest(`${repeated} is in the list twice.`);
};
