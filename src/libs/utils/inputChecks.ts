import { ProductGender } from "../enums/product.enum.js";
import Errors, { HttpCode } from "../Errors.js";
import { T } from "../types/common.js";

//* Small checks of raw JSON, shared by productInput.ts, sizeGuideInput.ts, reviewInput.ts and messageInput.ts

//!----- badRequest -----//
export const badRequest = (message: string): Errors =>
  new Errors(HttpCode.BAD_REQUEST, message);

//!----- isRecord -----//
export const isRecord = (value: unknown): value is T =>
  typeof value === "object" && value !== null && !Array.isArray(value);

//!----- parseRecord -----//
//* The JSON text of a multipart form. message: the answer if it isn't an object
export const parseRecord = (json: unknown, message: string): T => {
  try {
    const raw = JSON.parse(String(json));
    if (isRecord(raw)) return raw;
  } catch {
    //* not JSON: same answer as below
  }
  throw badRequest(message);
};

//!----- toList -----//
//* Anything that isn't a list of objects counts as empty
export const toList = (value: unknown): T[] =>
  Array.isArray(value) && value.every(isRecord) ? value : [];

//!----- toChoice -----//
export const toChoice = (
  value: unknown,
  choices: string[],
  field: string,
): string => {
  if (typeof value !== "string" || !choices.includes(value))
    throw badRequest(`Please choose a ${field}.`);
  return value;
};

//!----- toGender -----//
export const toGender = (value: unknown): ProductGender => {
  if (!Object.values(ProductGender).includes(value as ProductGender))
    throw badRequest("Please choose Men, Women or Unisex.");
  return value as ProductGender;
};
