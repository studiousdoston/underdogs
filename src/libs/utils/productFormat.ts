import { ProductColor, ProductGender } from "../enums/product.enum.js";
import { ColorEntry, SizeStock } from "../types/product.js";

//* Colors, sizes and genders as text, for the admin pages and the order messages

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

//!----- formatColorStock -----//
//* Like "Black: S 5, M 3". The space before the stock never breaks, so a size and its stock stay on one line
export const formatColorStock = ({
  color,
  variants,
}: ColorEntry<SizeStock>): string => {
  const sizes = variants.map(({ size, stock }) => `${formatSize(size)}\u00a0${stock}`);
  return `${formatColor(color)}: ${sizes.join(", ") || "-"}`;
};
