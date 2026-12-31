// libs/utils/accessorySizeValidation.ts
import { AccessoryCategory, AccessorySize } from "../enums/accessory.enum.js";
import Errors, { HttpCode } from "../Errors.js";

const CATEGORY_ALLOWED_SIZES: Record<AccessoryCategory, AccessorySize[]> = {
  [AccessoryCategory.SHOES]: [
    AccessorySize.SIZE_240,
    AccessorySize.SIZE_250,
    AccessorySize.SIZE_260,
    AccessorySize.SIZE_270,
    AccessorySize.SIZE_280,
    AccessorySize.SIZE_290,
    AccessorySize.SIZE_300,
  ],
  [AccessoryCategory.BOTTLES_SHAKERS]: [
    AccessorySize.VOL_0_5L,
    AccessorySize.VOL_1L,
    AccessorySize.VOL_1_5L,
  ],
  [AccessoryCategory.BAGS]: [AccessorySize.ONE_SIZE],
  [AccessoryCategory.SOCKS]: [
    AccessorySize.ONE_SIZE,
    AccessorySize.S,
    AccessorySize.M,
    AccessorySize.L,
  ],
  [AccessoryCategory.UNDERWEAR]: [
    AccessorySize.S,
    AccessorySize.M,
    AccessorySize.L,
    AccessorySize.XL,
  ],
  [AccessoryCategory.OTHERS]: Object.values(AccessorySize), // no real constraint — anything goes
};

//!----- getAllowedAccessorySizes -----//
export const getAllowedAccessorySizes = (
  category: AccessoryCategory,
): AccessorySize[] => CATEGORY_ALLOWED_SIZES[category];

export function validateAccessorySizesForCategory(
  category: AccessoryCategory,
  variants: { size: AccessorySize; stock: number }[],
): void {
  const allowed = getAllowedAccessorySizes(category);
  const invalid = variants.filter((v) => !allowed.includes(v.size));

  if (invalid.length > 0) {
    const badSizes = invalid.map((v) => v.size).join(", ");
    throw new Errors(
      HttpCode.BAD_REQUEST,
      `Invalid size(s) for category ${category}: ${badSizes}. Allowed: ${allowed.join(", ")}`,
    );
  }
}
