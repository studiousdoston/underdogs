import { ProductGender } from "../enums/product.enum.js";
import { Collab } from "../types/collab.js";
import { T } from "../types/common.js";
import { ProductListQuery } from "../types/product.js";
import { CATALOG_SORTS } from "./catalogQuery.js";
import { readPaging } from "./pagination.js";
import { ProductSource } from "./productSources.js";

//* The address of the admin product lists: reading it, and building every link from it

export const NO_COLLAB = "none";
export const ON_SALE = "sale";
export const NO_DISCOUNT = "none";
export const LIKES_SORT = "likes";
export const STOCK_SORT = "stock";
export const DEFAULT_SORT = "newest";
export const MAX_SEARCH = 100;

const DISCOUNTS = [ON_SALE, NO_DISCOUNT];
const SORTS: string[] = [...CATALOG_SORTS, LIKES_SORT, STOCK_SORT];

//!----- findChoice -----//
//* Only a known value gets through, never the raw value from the address
const findChoice = <V extends string>(
  choices: V[],
  value: unknown,
): V | undefined => choices.find((choice) => choice === value);

//!----- readListQuery -----//
//* Unknown values are ignored, also a collab that doesn't exist
export const readListQuery = (
  raw: T,
  { rules }: ProductSource,
  collabs: Collab[],
): ProductListQuery => {
  const search = typeof raw.search === "string" ? raw.search.trim() : "";
  const collabChoices = [NO_COLLAB, ...collabs.map(({ _id }) => String(_id))];
  return {
    search: search.slice(0, MAX_SEARCH) || undefined,
    category: findChoice(rules.categories, raw.category),
    collab: findChoice(collabChoices, raw.collab),
    for: findChoice(Object.values(ProductGender), raw.for),
    discount: findChoice(DISCOUNTS, raw.discount),
    status: findChoice(rules.statuses, raw.status),
    sort: findChoice(SORTS, raw.sort) ?? DEFAULT_SORT,
    page: readPaging(raw).page,
  };
};

//!----- toQueryText -----//
//* "category=SHIRTS&page=2"; only values that are in use
const toQueryText = ({ sort, page, ...filters }: ProductListQuery): string => {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(filters))
    if (value) params.set(name, value);
  if (sort !== DEFAULT_SORT) params.set("sort", sort);
  if (page > 1) params.set("page", String(page));
  return params.toString();
};

//!----- buildListUrl -----//
export const buildListUrl = (type: string, query: ProductListQuery): string => {
  const text = toQueryText(query);
  return `/admin/${type}/all${text && `?${text}`}`;
};

//!----- buildProductUrl -----//
//* Link to a product, or to an empty form with id "new". "back" is the list to return to
export const buildProductUrl = (
  type: string,
  id: string,
  query: ProductListQuery,
): string => {
  const back = toQueryText(query);
  const backText = back && `?${new URLSearchParams({ back })}`;
  return `/admin/product/${type}/${id}${backText}`;
};

//!----- readBackQuery -----//
//* "back" is read like the address of a list, so it can only lead to a list
export const readBackQuery = (
  back: unknown,
  source: ProductSource,
  collabs: Collab[],
): ProductListQuery => {
  const text = typeof back === "string" ? back : "";
  return readListQuery(
    Object.fromEntries(new URLSearchParams(text)),
    source,
    collabs,
  );
};

//!----- hasFilters -----//
//* A search or a filter; the sort is none
export const hasFilters = ({
  sort: _sort,
  page: _page,
  ...filters
}: ProductListQuery): boolean => Object.values(filters).some(Boolean);
