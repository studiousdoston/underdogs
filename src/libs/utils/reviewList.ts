import { T } from "../types/common.js";
import { AdminReview, ReviewListQuery } from "../types/review.js";
import { buildUrl, findChoice, hasFilters, ListFilter } from "./adminList.js";
import { isObjectIdText } from "./objectId.js";
import { readPaging } from "./pagination.js";
import { findSourceByType, productPageUrl } from "./productSources.js";
import { readSearch } from "./searchText.js";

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

type Condition = Record<string, unknown>;
interface ReviewChoice {
  value: string;
  name: string;
  condition: Condition;
}
interface ReviewFilter extends ListFilter {
  name: "stars" | "reply" | "status";
  choices: ReviewChoice[];
}

//* condition: what the choice means in the database
export const REVIEW_FILTERS: ReviewFilter[] = [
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

//!----- readReviewListQuery -----//
//* Unknown values are ignored, also an invalid memberId
export const readReviewListQuery = (raw: T): ReviewListQuery => {
  const query: ReviewListQuery = {
    memberId: isObjectIdText(raw.memberId) ? raw.memberId : undefined,
    search: readSearch(raw.search) || undefined,
    page: readPaging(raw).page,
  };
  for (const { name, choices } of REVIEW_FILTERS)
    query[name] = findChoice(
      choices.map(({ value }) => value),
      raw[name],
    );
  return query;
};

//!----- toFilterConditions -----//
//* The conditions of the chosen filters, without the customer and the search
export const toFilterConditions = (query: ReviewListQuery): Condition =>
  Object.assign(
    {},
    ...REVIEW_FILTERS.map(
      ({ name, choices }) =>
        choices.find(({ value }) => value === query[name])?.condition,
    ),
  );

//!----- hasReviewFilters -----//
//* The customer is no filter: "Clear filters" keeps it
export const hasReviewFilters = ({
  memberId: _memberId,
  ...query
}: ReviewListQuery): boolean => hasFilters(query);

//!----- buildReviewsUrl -----//
export const buildReviewsUrl = (query: ReviewListQuery): string =>
  buildUrl(REVIEWS_PATH, query);

//!----- customerReviewsUrl -----//
//* All reviews of one customer; with a reviewId the browser jumps to this review
export const customerReviewsUrl = (
  memberId: unknown,
  reviewId?: unknown,
): string => {
  const url = buildReviewsUrl({ memberId: String(memberId), page: 1 });
  return reviewId ? `${url}#review-${reviewId}` : url;
};

//!----- reviewedProductUrl -----//
export const reviewedProductUrl = ({
  productType,
  productId,
}: AdminReview): string =>
  productPageUrl(findSourceByType(productType).prefix, productId);
