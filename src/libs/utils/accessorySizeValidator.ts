import { AccessoryCategory, AccessorySize } from "../enums/accessory.enum.js";

/**
 * TODO: Category/size validation — AccessorySize mixes clothing sizes (S-XL),
 * shoe sizes in mm (240-300), and bottle volumes (0.5L-1.5L) into one enum.
 * Mongoose's `enum` validator can't check "does this size belong to this category,"
 * so call this manually in the controller before saving/updating an Accessory.
 *
 * Usage:
 *   if (!isValidSizeForCategory(accessoryCategory, variant.size)) {
 *     throw new Error(`Invalid size "${variant.size}" for category "${accessoryCategory}"`);
 *   }
 */

const CATEGORY_SIZE_MAP: Record<AccessoryCategory, AccessorySize[]> = {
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
    AccessorySize.S,
    AccessorySize.M,
    AccessorySize.L,
    AccessorySize.XL,
  ],
  [AccessoryCategory.UNDERWEAR]: [
    AccessorySize.S,
    AccessorySize.M,
    AccessorySize.L,
    AccessorySize.XL,
  ],
  [AccessoryCategory.OTHERS]: [AccessorySize.ONE_SIZE],
};

export const isValidSizeForCategory = (
  category: AccessoryCategory,
  size: AccessorySize,
): boolean => {
  const allowedSizes = CATEGORY_SIZE_MAP[category];
  return allowedSizes?.includes(size) ?? false;
};

/**
 * Validates all variants on an accessory at once — use this in the
 * create/update controller before calling .save().
 */
export const validateAccessoryVariants = (
  category: AccessoryCategory,
  variants: { size: AccessorySize; stock: number }[],
): void => {
  const invalid = variants.filter(
    (v) => !isValidSizeForCategory(category, v.size),
  );
  if (invalid.length > 0) {
    const invalidSizes = invalid.map((v) => v.size).join(", ");
    throw new Error(
      `Invalid size(s) for category "${category}": ${invalidSizes}`,
    );
  }
};
