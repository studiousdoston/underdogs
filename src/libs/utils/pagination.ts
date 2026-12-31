import { T } from "../types/common.js";

//* Paging for the admin lists; the links below a list are in views/includes/pagination.ejs

export const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 50;

export interface Paging {
  page: number;
  limit: number;
}

//!----- toPositiveInt -----//
//* Query value -> whole number above 0, else the fallback.
//* resolvePositiveInt (storefront) is different: there 0 and negative numbers become 1
const toPositiveInt = (value: unknown, fallback: number): number => {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 ? num : fallback;
};

//!----- readPaging -----//
//* ?page and ?limit of an admin list
export const readPaging = (query: T): Paging => ({
  page: toPositiveInt(query.page, 1),
  limit: Math.min(toPositiveInt(query.limit, DEFAULT_PAGE_SIZE), MAX_PAGE_SIZE),
});

//!----- countPages -----//
//* At least 1, so an empty list still shows "Page 1 of 1"
export const countPages = (total: number, limit: number): number =>
  Math.max(1, Math.ceil(total / limit));

//!----- findPage -----//
//* The page to show: the last one if the asked page doesn't exist
export const findPage = (
  total: number,
  askedPage: number,
): { page: number; totalPages: number } => {
  const totalPages = countPages(total, DEFAULT_PAGE_SIZE);
  return { page: Math.min(askedPage, totalPages), totalPages };
};
