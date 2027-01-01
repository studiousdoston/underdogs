import { DEFAULT_GENDER, ProductGender } from "../enums/product.enum.js";
import { ProductSource } from "./productSources.js";

//* Who a product is for, as a database condition. The only place with this rule

type Condition = Record<string, unknown>;

//* The values of ?for= in the storefront
const PEOPLE = new Map<unknown, ProductGender>([
  ["men", ProductGender.MEN],
  ["women", ProductGender.WOMEN],
]);

//!----- findPerson -----//
//* Unknown values are ignored
export const findPerson = (value: unknown): ProductGender | undefined =>
  PEOPLE.get(value);

//!----- hasGender -----//
//* Exactly these values. A product without the field counts as the default of its type
export const hasGender = (
  { prefix, type }: ProductSource,
  genders: ProductGender[],
): Condition => ({
  [`${prefix}Gender`]: {
    $in: genders.includes(DEFAULT_GENDER[type]) ? [...genders, null] : genders,
  },
});

//!----- fitsPerson -----//
//* Men get men's and unisex products, women get women's and unisex. Nobody or UNISEX: all products
export const fitsPerson = (
  source: ProductSource,
  person?: ProductGender,
): Condition =>
  !person || person === ProductGender.UNISEX
    ? {}
    : hasGender(source, [person, ProductGender.UNISEX]);
