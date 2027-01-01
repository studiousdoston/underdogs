import { AccessoryCategory } from "../enums/accessory.enum.js";
import { ItemSize } from "../enums/order.enum.js";
import { ProductColor, ProductGender } from "../enums/product.enum.js";

//* Colors, categories, sizes, genders and statuses as text, for the admin pages and the order messages

//!----- capitalize -----//
const capitalize = (value: string): string =>
  value.charAt(0) + value.slice(1).toLowerCase();

//!----- formatColor -----//
//* "BLACK" -> "Black"
export const formatColor = (color: ProductColor): string => capitalize(color);

//* Names that aren't just the words of the value
const CATEGORY_NAMES = new Map<string, string>([
  [AccessoryCategory.BOTTLES_SHAKERS, "Bottles & shakers"],
]);

//!----- formatCategory -----//
//* "SPORTS_BRAS" -> "Sports bras"
export const formatCategory = (category: string): string =>
  CATEGORY_NAMES.get(category) ?? capitalize(category.replace(/_/g, " "));

//!----- formatGender -----//
//* "MEN" -> "Men"
export const formatGender = (gender: ProductGender): string =>
  capitalize(gender);

//!----- formatSize -----//
export const formatSize = (size: string): string =>
  size === "ONE_SIZE" ? "One size" : size;

//!----- formatColorAndSize -----//
//* "Black, M"; without a color only the size
export const formatColorAndSize = (
  color: ProductColor | undefined,
  size: string,
): string =>
  color ? `${formatColor(color)}, ${formatSize(size)}` : formatSize(size);

//!----- formatVariant -----//
//* "Black, size L" or "Black, one size"; without a color (items from before the colors) "Size L"
export const formatVariant = (
  color: ProductColor | undefined,
  size: ItemSize,
): string => {
  const sizeText =
    size === ItemSize.ONE_SIZE ? formatSize(size) : `Size ${formatSize(size)}`;
  if (!color) return sizeText;
  return `${formatColor(color)}, ${sizeText.charAt(0).toLowerCase()}${sizeText.slice(1)}`;
};

//!----- formatStatus -----//
//* "ACTIVE" -> "Active"
export const formatStatus = (status: string): string => capitalize(status);
