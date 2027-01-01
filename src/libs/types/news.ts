import { Member } from "./member.js";

//* The pages of the storefront that can have a red dot
export type NewsPage = "reviews" | "orders" | "messages";

//* true: the shop did something on this page that the customer hasn't seen yet
export type News = Record<NewsPage, boolean>;

//* Missing until the page was seen for the first time
export type SeenDates = Pick<
  Member,
  "memberReviewsSeenAt" | "memberOrdersSeenAt" | "memberMessagesSeenAt"
>;
