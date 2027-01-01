import { ProductGender } from "../enums/product.enum.js";
import { Collab } from "../types/collab.js";
import { T } from "../types/common.js";
import { ProductListQuery } from "../types/product.js";
import {
  buildUrl,
  buildUrlWithBack,
  DEFAULT_SORT,
  findChoice,
  parseBack,
} from "./adminList.js";
import { CATALOG_SORTS } from "./catalogQuery.js";
import { readPaging } from "./pagination.js";
import { productPageUrl, ProductSource } from "./productSources.js";
import { readSearch } from "./searchText.js";

//* What only the product lists have in their address; the rest is in adminList.ts

export const NO_COLLAB = "none";
export const ON_SALE = "sale";
export const NO_DISCOUNT = "none";
export const LIKES_SORT = "likes";
export const STOCK_SORT = "stock";

const DISCOUNTS = [ON_SALE, NO_DISCOUNT];
const SORTS: string[] = [...CATALOG_SORTS, LIKES_SORT, STOCK_SORT];

//!----- readListQuery -----//
//* Unknown values are ignored, also a collab that doesn't exist
export const readListQuery = (
  raw: T,
  { rules }: ProductSource,
  collabs: Collab[],
): ProductListQuery => {
  const collabChoices = [NO_COLLAB, ...collabs.map(({ _id }) => String(_id))];
  return {
    search: readSearch(raw.search) || undefined,
    category: findChoice(rules.categories, raw.category),
    collab: findChoice(collabChoices, raw.collab),
    for: findChoice(Object.values(ProductGender), raw.for),
    discount: findChoice(DISCOUNTS, raw.discount),
    status: findChoice(rules.statuses, raw.status),
    sort: findChoice(SORTS, raw.sort) ?? DEFAULT_SORT,
    page: readPaging(raw).page,
  };
};

//!----- toListPath -----//
export const toListPath = (type: string): string => `/admin/${type}/all`;

//!----- buildListUrl -----//
export const buildListUrl = (type: string, query: ProductListQuery): string =>
  buildUrl(toListPath(type), query);

//!----- buildProductUrl -----//
//* Link to a product, or to an empty form with id "new"
export const buildProductUrl = (
  type: string,
  id: string,
  query: ProductListQuery,
): string => buildUrlWithBack(productPageUrl(type, id), query);

//!----- readBackQuery -----//
export const readBackQuery = (
  back: unknown,
  source: ProductSource,
  collabs: Collab[],
): ProductListQuery => readListQuery(parseBack(back), source, collabs);
