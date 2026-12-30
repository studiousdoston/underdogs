import Errors, { HttpCode } from "../Errors.js";

const NICK_MIN = 2;
const NICK_MAX = 20;
const NICK_RULE = `Username must be ${NICK_MIN} to ${NICK_MAX} characters.`;

const PASSWORD_MIN = 8;
const PASSWORD_MAX_BYTES = 72; //* bcrypt ignores everything after 72 bytes
const PASSWORD_MISSING = "Please enter a password.";
const PASSWORD_TOO_SHORT = `Password must be at least ${PASSWORD_MIN} characters.`;
const PASSWORD_TOO_LONG = "This password is too long. Please choose a shorter one.";

//!----- isFilledText -----//
export const isFilledText = (value: unknown): value is string =>
  typeof value === "string" && value.trim() !== "";

//!----- toTrimmedText -----//
export const toTrimmedText = (value: unknown, field: string): string => {
  if (typeof value !== "string")
    throw new Errors(HttpCode.BAD_REQUEST, `${field} must be text`);
  return value.trim();
};

//!----- toValidNick -----//
//* Returns the trimmed username
export const toValidNick = (value: unknown): string => {
  const nick = toTrimmedText(value, "memberNick");
  if (nick.length < NICK_MIN || nick.length > NICK_MAX)
    throw new Errors(HttpCode.BAD_REQUEST, NICK_RULE);
  return nick;
};

//!----- toValidNewPassword -----//
//* Only for new passwords, never for login: older members may have a shorter one.
//* Not trimmed, but only spaces is refused, because login refuses it too
export const toValidNewPassword = (value: unknown): string => {
  if (!isFilledText(value))
    throw new Errors(HttpCode.BAD_REQUEST, PASSWORD_MISSING);
  if (value.length < PASSWORD_MIN)
    throw new Errors(HttpCode.BAD_REQUEST, PASSWORD_TOO_SHORT);
  if (Buffer.byteLength(value, "utf8") > PASSWORD_MAX_BYTES)
    throw new Errors(HttpCode.BAD_REQUEST, PASSWORD_TOO_LONG);
  return value;
};
