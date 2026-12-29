//!----- roundPrice -----//
//* Rounds a money value to 2 decimals
export const roundPrice = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

//!----- getDiscountedPrice -----//
//* Price after a percent discount; a missing discount (old products) counts as 0
export const getDiscountedPrice = (price: number, discount?: number): number =>
  roundPrice((price * (100 - (discount ?? 0))) / 100);
