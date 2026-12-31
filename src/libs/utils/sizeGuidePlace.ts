import { DEFAULT_GENDER, ProductGender } from "../enums/product.enum.js";
import { T } from "../types/common.js";
import { SizeGuidePlace } from "../types/sizeGuide.js";
import { findChoice } from "./adminList.js";
import { toChoice, toGender } from "./inputChecks.js";
import { formatCategory, formatGender } from "./productFormat.js";
import { getProductSource, PRODUCT_TYPES } from "./productSources.js";

//* Which size table: reading it from the address or a request, its link and its names

//!----- readPlace -----//
//* From the address. Unknown values become the first choice
export const readPlace = (raw: T): SizeGuidePlace => {
  const type = findChoice(PRODUCT_TYPES, raw.type) ?? PRODUCT_TYPES[0];
  const source = getProductSource(type);
  return {
    type,
    category:
      findChoice(source.rules.categories, raw.category) ??
      source.rules.categories[0],
    gender:
      findChoice(Object.values(ProductGender), raw.for) ??
      DEFAULT_GENDER[source.type],
  };
};

//!----- toPlace -----//
//* From a request that saves something. Unknown values are a 400
export const toPlace = (raw: T): SizeGuidePlace => {
  const type = toChoice(raw.type, PRODUCT_TYPES, "product type");
  return {
    type,
    category: toChoice(
      raw.category,
      getProductSource(type).rules.categories,
      "category",
    ),
    gender: toGender(raw.for),
  };
};

//!----- buildPlaceUrl -----//
export const buildPlaceUrl = ({
  type,
  category,
  gender,
}: SizeGuidePlace): string =>
  `/admin/size-guide?${new URLSearchParams({ type, category, for: gender })}`;

//!----- formatPlace -----//
//* For the admin: "Shirts, Men"
export const formatPlace = (category: string, gender: ProductGender): string =>
  `${formatCategory(category)}, ${formatGender(gender)}`;

//!----- formatPlaceTitle -----//
//* For customers: "Shirts for men", "Shirts, unisex"
export const formatPlaceTitle = (
  category: string,
  gender: ProductGender,
): string => {
  const link = gender === ProductGender.UNISEX ? ", " : " for ";
  return `${formatCategory(category)}${link}${gender.toLowerCase()}`;
};
