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
//* 0 once the products total reaches freeShippingFrom, otherwise the shipping fee
export const getShippingFee = (
  productsTotal: number,
  settings: ShippingSettings,
): number =>
  productsTotal >= settings.freeShippingFrom ? 0 : settings.shippingFee;
