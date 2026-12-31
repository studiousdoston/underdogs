import Errors, { HttpCode, Message } from "../Errors.js";

const DUPLICATE_KEY = 11000;

//!----- isDuplicateKey -----//
//* A unique index was hit
export const isDuplicateKey = (err: unknown): boolean =>
  (err as { code?: unknown } | null)?.code === DUPLICATE_KEY;

//!----- throwIfDuplicateMember -----//
//* A unique index on members was hit: 400 that names the taken field. Other errors are left to the caller
export const throwIfDuplicateMember = (err: unknown): void => {
  if (!isDuplicateKey(err)) return;

  throw new Errors(
    HttpCode.BAD_REQUEST,
    duplicateFieldMessage((err as { keyPattern?: object }).keyPattern),
  );
};

//!----- duplicateFieldMessage -----//
//* keyPattern names the unique index that was hit, e.g. { memberEmail: 1 }
const duplicateFieldMessage = (keyPattern: object = {}): Message => {
  if ("memberEmail" in keyPattern) return Message.USED_EMAIL;
  if ("memberNick" in keyPattern) return Message.USED_NICK;
  if ("memberPhone" in keyPattern) return Message.USED_PHONE;
  return Message.USED_NICK_EMAIL;
};
