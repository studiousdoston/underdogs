import { ProductType } from "../enums/like.enum.js";
import { ReviewSummary, StarCounts } from "../types/review.js";
import { findSourceByType } from "./productSources.js";

//* The numbers of a product's reviews, shared by the services and the script reviews:count

//!----- toSummary -----//
//* ratings: how many visible reviews have this number of stars; missing ones are 0
export const toSummary = (
  ratings: { rating: number; count: number }[],
): ReviewSummary => {
  const stars: StarCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const { rating, count } of ratings)
    stars[rating as keyof StarCounts] = count;

  const count = ratings.reduce((sum, entry) => sum + entry.count, 0);
  const total = ratings.reduce((sum, entry) => sum + entry.rating * entry.count, 0);
  return { average: toAverage(total, count), count, stars };
};

//!----- toAverage -----//
//* One decimal, rounded half up: 4.25 -> 4.3
const toAverage = (total: number, count: number): number =>
  count === 0 ? 0 : Math.round((total * 10) / count) / 10;

//!----- toRatingFields -----//
//* The fields on the product, like clothRating and clothReviewCount
export const toRatingFields = (
  productType: ProductType,
  { average, count }: ReviewSummary,
): Record<string, number> => {
  const { prefix } = findSourceByType(productType);
  return { [`${prefix}Rating`]: average, [`${prefix}ReviewCount`]: count };
};
