//* The search text of the admin lists and the storefront: normal text, never a pattern

export const MAX_SEARCH = 100;

//!----- readSearch -----//
//* Raw value from the address -> trimmed text; empty if there is none. MongoDB refuses the character \0
export const readSearch = (value: unknown): string =>
  typeof value === "string"
    ? value.replace(/\0/g, "").trim().slice(0, MAX_SEARCH)
    : "";

//!----- escapeRegex -----//
const escapeRegex = (text: string): string =>
  text.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");

//!----- containsText -----//
//* Condition for one field, upper and lower case are the same
export const containsText = (text: string) => ({
  $regex: escapeRegex(text),
  $options: "i",
});

//!----- startsWithText -----//
export const startsWithText = (text: string) => ({
  $regex: `^${escapeRegex(text)}`,
  $options: "i",
});
