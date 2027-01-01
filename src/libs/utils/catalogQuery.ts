import { PipelineStage } from "mongoose";
import { ClothStatus } from "../enums/cloth.enum.js";
import { findChoice } from "./adminList.js";
import { findPerson, fitsPerson } from "./productGender.js";
import { ProductSource } from "./productSources.js";

//* Shared query building for the storefront catalog pages (clothes, accessories)

export const CATALOG_SORTS = [
  "price_asc",
  "price_desc",
  "newest",
  "popular",
] as const;
export type CatalogSort = (typeof CATALOG_SORTS)[number];

//* Product field names used for sorting (clothPrice, accessoryPrice, ...)
export interface CatalogFields {
  price: string;
  discount: string;
  soldNum: string;
}

//* Raw values from the address. Unknown ones are ignored
export interface CatalogParams {
  category?: unknown;
  for?: unknown;
  sale?: unknown;
  sort?: unknown;
  page?: unknown;
  limit?: unknown;
}

const DEFAULT_SORT: CatalogSort = "newest";
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 8;

//* Temporary field: only lives inside the pipeline, never saved or returned
export const SORT_PRICE_FIELD = "sortPrice";

//* The own size table has its own endpoint, so product lists don't send it.
//* find() leaves it out by the schema, aggregate() needs this stage
export const WITHOUT_SIZE_GUIDE: PipelineStage.Unset = {
  $unset: ["clothSizeGuide", "accessorySizeGuide"],
};

//!----- isActiveProduct -----//
//* Condition for what the storefront shows. ACTIVE is the same value in AccessoryStatus
export const isActiveProduct = (prefix: string): Record<string, unknown> => ({
  [`${prefix}Status`]: ClothStatus.ACTIVE,
});

//!----- buildCatalogFilter -----//
//* Only known values get into the query, never a raw one from the address
export const buildCatalogFilter = (
  source: ProductSource,
  params: CatalogParams,
): Record<string, unknown> => {
  const { prefix, rules } = source;
  const category = findChoice(rules.categories, params.category);
  return {
    ...isActiveProduct(prefix),
    ...fitsPerson(source, findPerson(params.for)),
    ...(category && { [`${prefix}Category`]: category }),
    ...(params.sale === "true" && { [`${prefix}Discount`]: { $gt: 0 } }),
  };
};

//!----- resolveCatalogSort -----//
//* Known sort value, otherwise newest
export const resolveCatalogSort = (value: unknown): CatalogSort =>
  CATALOG_SORTS.find((sort) => sort === value) ?? DEFAULT_SORT;

//!----- resolvePositiveInt -----//
//* Whole number (number or numeric text): below 1 becomes 1; anything else gets the default
export const resolvePositiveInt = (value: unknown, fallback: number): number => {
  if (typeof value === "string" && value.trim() === "") return fallback;
  const parsed = typeof value === "string" ? Number(value) : value;
  if (typeof parsed !== "number" || !Number.isSafeInteger(parsed))
    return fallback;
  return Math.max(parsed, 1);
};

//!----- discountedPriceExpr -----//
//* Same math as getDiscountedPrice: round2(price * (100 - discount) / 100),
//* rounding half up like Math.round (not $round, which rounds half to even)
export const discountedPriceExpr = (fields: CatalogFields) => {
  const discount = { $ifNull: [`$${fields.discount}`, 0] };
  const rawPrice = {
    $divide: [
      { $multiply: [`$${fields.price}`, { $subtract: [100, discount] }] },
      100,
    ],
  };
  const cents = {
    $multiply: [{ $add: [rawPrice, Number.EPSILON] }, 100],
  };
  return { $divide: [{ $floor: { $add: [cents, 0.5] } }, 100] };
};

//!----- sortStage -----//
//* _id is always the last key, so equal values keep a stable order across pages
export const sortStage = (
  sort: CatalogSort,
  fields: CatalogFields,
): PipelineStage.Sort => {
  const sortMap: Record<CatalogSort, Record<string, 1 | -1>> = {
    price_asc: { [SORT_PRICE_FIELD]: 1, _id: 1 },
    price_desc: { [SORT_PRICE_FIELD]: -1, _id: -1 },
    newest: { createdAt: -1, _id: -1 },
    popular: { [fields.soldNum]: -1, _id: -1 },
  };
  return { $sort: sortMap[sort] };
};

//!----- buildCatalogPipeline -----//
//* filter -> calculate -> sort -> skip -> limit -> drop the size table and the temporary field
export const buildCatalogPipeline = (
  filter: Record<string, unknown>,
  fields: CatalogFields,
  params: CatalogParams,
): PipelineStage[] => {
  const sort = resolveCatalogSort(params.sort);
  const page = resolvePositiveInt(params.page, DEFAULT_PAGE);
  const limit = resolvePositiveInt(params.limit, DEFAULT_LIMIT);
  const byPrice = sort === "price_asc" || sort === "price_desc";

  return [
    { $match: filter },
    ...(byPrice
      ? [{ $addFields: { [SORT_PRICE_FIELD]: discountedPriceExpr(fields) } }]
      : []),
    sortStage(sort, fields),
    { $skip: (page - 1) * limit },
    { $limit: limit },
    WITHOUT_SIZE_GUIDE,
    ...(byPrice ? [{ $project: { [SORT_PRICE_FIELD]: 0 as const } }] : []),
  ];
};
