import { ClientSession } from "mongoose";
import { ReviewSummary } from "../../libs/types/review.js";
import { toRatingFields, toSummary } from "../../libs/utils/reviewSummary.js";
import ReviewModel from "../../schema/Review.model.js";
import { Change, Plan, previewOrWrite } from "../shared/plan.js";
import {
  describeProduct,
  loadProducts,
  StoredProduct,
} from "../shared/products.js";

//* Sets the average and the number of reviews on every product where they are missing or wrong:
//* products from before the reviews, and products put back from a backup

interface RatingCount {
  productId: unknown;
  rating: number;
  count: number;
}

//!----- loadSummaries -----//
//* Product id -> its numbers. Hidden reviews don't count; products without reviews are not in it
const loadSummaries = async (
  session?: ClientSession,
): Promise<Map<string, ReviewSummary>> => {
  const counts = await ReviewModel.aggregate<RatingCount>([
    { $match: { isHidden: false } },
    {
      $group: {
        _id: { productId: "$productId", rating: "$reviewRating" },
        count: { $sum: 1 },
      },
    },
    {
      $project: {
        _id: 0,
        productId: "$_id.productId",
        rating: "$_id.rating",
        count: 1,
      },
    },
  ])
    .session(session ?? null)
    .exec();

  const byProduct = new Map<string, RatingCount[]>();
  for (const entry of counts) {
    const id = String(entry.productId);
    byProduct.set(id, [...(byProduct.get(id) ?? []), entry]);
  }
  return new Map([...byProduct].map(([id, list]) => [id, toSummary(list)]));
};

//!----- planCount -----//
const planCount = async (session?: ClientSession): Promise<Plan> => {
  const products = await loadProducts(session);
  const summaries = await loadSummaries(session);
  const getFields = ({ source, id }: StoredProduct) =>
    toRatingFields(source.type, summaries.get(id) ?? toSummary([]));

  const toFix = products.filter((product) =>
    Object.entries(getFields(product)).some(
      ([field, value]) => product.doc[field] !== value,
    ),
  );

  return {
    changes: toFix.map(
      (product): Change => ({
        source: product.source,
        operation: {
          updateOne: {
            filter: { _id: product.doc._id },
            update: { $set: getFields(product) },
          },
        },
      }),
    ),
    details: toFix.map(
      (product) =>
        `${describeProduct(product)}: ${JSON.stringify(getFields(product))}`,
    ),
    summary: [
      `Products to correct: ${toFix.length}`,
      `Skipped, already right: ${products.length - toFix.length}`,
    ],
  };
};

//!----- countReviews -----//
const countReviews = (write: boolean): Promise<string[]> =>
  previewOrWrite("reviews", write, planCount);

export default countReviews;
