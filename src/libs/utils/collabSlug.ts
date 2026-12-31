//!----- toCollabSlug -----//
//* "Nike x Underdogs" -> "nike-x-underdogs". Letters of every language stay; empty if the name has no letter or number
export const toCollabSlug = (collabName: string): string =>
  collabName
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/(^-|-$)+/g, "");
