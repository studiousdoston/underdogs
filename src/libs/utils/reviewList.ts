import { T } from "../types/common.js";
import { ReviewListQuery } from "../types/review.js";
import { findChoice, ListFilter } from "./adminList.js";
import { readPaging } from "./pagination.js";
import { readSearch } from "./searchText.js";

//* The filters of the admin list of reviews, as they are in the address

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
//* Unknown values are ignored
export const readReviewListQuery = (raw: T): ReviewListQuery => {
  const query: ReviewListQuery = {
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
//* The conditions of the chosen filters, without the search
export const toFilterConditions = (query: ReviewListQuery): Condition =>
  Object.assign(
    {},
    ...REVIEW_FILTERS.map(
      ({ name, choices }) =>
        choices.find(({ value }) => value === query[name])?.condition,
    ),
  );
