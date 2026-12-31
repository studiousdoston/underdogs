import { T } from "../types/common.js";
import { NewReviewInput, ReviewInput } from "../types/review.js";
import { badRequest, parseRecord } from "./inputChecks.js";
import { isFilledText } from "./memberRules.js";
import { isObjectIdText } from "./objectId.js";
import { hasNoRepeats } from "./productColors.js";

//* Checks the JSON of the review form, and the reply of the admin. Every message is shown to the customer as it is.
//* Everything else in the JSON (color, size, isHidden, ...) is ignored

export const MAX_REVIEW_PHOTOS = 3;
export const MAX_REVIEW_TEXT = 1000;
export const MAX_REPLY_TEXT = 1000;
export const REVIEW_RATING = { min: 1, max: 5 };
export const REVIEW_HEIGHT = { min: 100, max: 250 };
export const REVIEW_WEIGHT = { min: 30, max: 250 };

const DATA_MISSING = "The review data is missing. Please reload the page.";
const PHOTOS_MISSING = "The photos are missing. Please reload the page and try again.";

interface Range {
  min: number;
  max: number;
}

//!----- toNewReviewInput -----//
//* photos may be left out: a new review has none then
export const toNewReviewInput = (json: unknown): NewReviewInput => {
  const raw = parseRecord(json, DATA_MISSING);
  if (!isObjectIdText(raw.orderItemId))
    throw badRequest("Please choose a product to review.");
  return {
    ...toFields({ ...raw, photos: raw.photos ?? [] }),
    orderItemId: raw.orderItemId,
  };
};

//!----- toReviewInput -----//
//* The whole review again. photos must be sent, so photos are never deleted by accident
export const toReviewInput = (json: unknown): ReviewInput =>
  toFields(parseRecord(json, DATA_MISSING));

//!----- toReplyText -----//
//* The reply of the admin
export const toReplyText = (value: unknown): string => {
  if (!isFilledText(value)) throw badRequest("Please write a reply.");

  const text = value.trim();
  if (text.length > MAX_REPLY_TEXT)
    throw badRequest(`The reply can be at most ${MAX_REPLY_TEXT} characters.`);
  return text;
};

//!----- toFields -----//
const toFields = (raw: T): ReviewInput => ({
  rating: toRating(raw.rating),
  text: toReviewText(raw.text),
  height: toOptionalNumber(raw.height, REVIEW_HEIGHT, "Height", "cm"),
  weight: toOptionalNumber(raw.weight, REVIEW_WEIGHT, "Weight", "kg"),
  photos: toPhotos(raw.photos),
});

//!----- isWholeNumberIn -----//
const isWholeNumberIn = (value: unknown, { min, max }: Range): value is number =>
  Number.isInteger(value) &&
  (value as number) >= min &&
  (value as number) <= max;

//!----- toRating -----//
const toRating = (value: unknown): number => {
  if (!isWholeNumberIn(value, REVIEW_RATING))
    throw badRequest("Please choose 1 to 5 stars.");
  return value;
};

//!----- toReviewText -----//
const toReviewText = (value: unknown): string | undefined => {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") throw badRequest("The review must be text.");

  const text = value.trim();
  if (text.length > MAX_REVIEW_TEXT)
    throw badRequest(`The review can be at most ${MAX_REVIEW_TEXT} characters.`);
  return text || undefined;
};

//!----- toOptionalNumber -----//
const toOptionalNumber = (
  value: unknown,
  range: Range,
  name: string,
  unit: string,
): number | undefined => {
  if (value === undefined || value === null) return undefined;
  if (!isWholeNumberIn(value, range))
    throw badRequest(
      `${name} must be a whole number from ${range.min} to ${range.max} ${unit}.`,
    );
  return value;
};

//!----- toPhotos -----//
const toPhotos = (value: unknown): string[] => {
  if (!Array.isArray(value) || !value.every(isFilledText))
    throw badRequest(PHOTOS_MISSING);
  if (value.length > MAX_REVIEW_PHOTOS)
    throw badRequest(`A review can have at most ${MAX_REVIEW_PHOTOS} photos.`);
  if (!hasNoRepeats(value)) throw badRequest("A photo is in the list twice.");
  return value;
};
