import { ProductColor, ProductGender } from "../enums/product.enum.js";

//* Colors, sizes, genders and statuses as text, for the admin pages and the order messages

//!----- capitalize -----//
const capitalize = (value: string): string =>
  value.charAt(0) + value.slice(1).toLowerCase();

//!----- formatColor -----//
//* "BLACK" -> "Black"
export const formatColor = (color: ProductColor): string => capitalize(color);

//!----- formatGender -----//
//* "MEN" -> "Men"
export const formatGender = (gender: ProductGender): string =>
  capitalize(gender);

//!----- formatSize -----//
export const formatSize = (size: string): string =>
  size === "ONE_SIZE" ? "One size" : size;

//!----- formatStatus -----//
//* "ACTIVE" -> "Active"
export const formatStatus = (status: string): string => capitalize(status);
