import { AdminReview, ReviewListQuery } from "../types/review.js";
import { buildUrl, ConditionFilter, customerListUrl } from "./adminList.js";
import { findSourceByType, productPageUrl } from "./productSources.js";

//* The admin list of reviews: its address, its filters and the links to it

export const REVIEWS_PATH = "/admin/review/all";

//* The numbers on the admin home and the lists behind them
export const UNANSWERED_QUERY: ReviewListQuery = {
  reply: "none",
  status: "visible",
  page: 1,
};
export const LOW_UNANSWERED_QUERY: ReviewListQuery = {
  ...UNANSWERED_QUERY,
  stars: "1-2",
};

export const REVIEW_FILTERS: ConditionFilter<"stars" | "reply" | "status">[] = [
  {
    name: "stars",
    label: "Stars",
    choices: [
      { value: "1-2", name: "1 or 2", condition: { reviewRating: { $lte: 2 } } },
      { value: "3", name: "3", condition: { reviewRating: 3 } },
      { value: "4-5", name: "4 or 5", condition: { reviewRating: { $gte: 4 } } },
    ],
  },
  {
    name: "reply",
    label: "Reply",
    choices: [
      { value: "none", name: "No reply yet", condition: { reviewReply: null } },
      {
        value: "replied",
        name: "Replied",
        condition: { reviewReply: { $ne: null } },
      },
    ],
  },
  {
    name: "status",
    label: "Status",
    choices: [
      { value: "visible", name: "Visible", condition: { isHidden: false } },
      { value: "hidden", name: "Hidden", condition: { isHidden: true } },
    ],
  },
];

//!----- buildReviewsUrl -----//
export const buildReviewsUrl = (query: ReviewListQuery): string =>
  buildUrl(REVIEWS_PATH, query);

//!----- customerReviewsUrl -----//
//* All reviews of one customer; with a reviewId the browser jumps to this review
export const customerReviewsUrl = (
  memberId: unknown,
  reviewId?: unknown,
): string =>
  customerListUrl(REVIEWS_PATH, memberId, reviewId ? `review-${reviewId}` : undefined);

//!----- reviewedProductUrl -----//
export const reviewedProductUrl = ({
  productType,
  productId,
}: AdminReview): string =>
  productPageUrl(findSourceByType(productType).prefix, productId);
