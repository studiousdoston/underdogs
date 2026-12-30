import { Country } from "../enums/country.enum.js";
import { ShippingSettings } from "../types/setting.js";

//!----- roundPrice -----//
//* Rounds a money value to 2 decimals
export const roundPrice = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

//!----- getDiscountedPrice -----//
//* Price after a percent discount; a missing discount (old products) counts as 0
export const getDiscountedPrice = (price: number, discount?: number): number =>
  roundPrice((price * (100 - (discount ?? 0))) / 100);

//!----- getShippingFee -----//
//* KR: 0 once the products total reaches freeShippingFrom, otherwise shippingFee.
//* Other countries: always shippingFeeAbroad
export const getShippingFee = (
  country: Country,
  productsTotal: number,
  settings: ShippingSettings,
): number => {
  if (country !== Country.KR) return settings.shippingFeeAbroad;
  return productsTotal >= settings.freeShippingFrom ? 0 : settings.shippingFee;
};
