import { Schema } from "mongoose";
import { Reply } from "../types/reply.js";
import { badRequest } from "./inputChecks.js";
import { isFilledText } from "./memberRules.js";
import orderFormat from "./orderFormat.js";

//* The answer of the admin, the same for reviews and messages: its schema, its rules and how the page gets it

//!----- buildReplySchema -----//
export const buildReplySchema = (maxLength: number) =>
  new Schema<Reply>(
    {
      text: { type: String, required: true, trim: true, maxlength: maxLength },
      repliedAt: { type: Date, required: true },
    },
    { _id: false },
  );

//!----- toReplyText -----//
//* Raw value from the body. what: the word on the page, "reply" or "answer"
export const toReplyText = (
  value: unknown,
  maxLength: number,
  what: string,
): string => {
  if (!isFilledText(value)) throw badRequest(`Please write your ${what}.`);

  const text = value.trim();
  if (text.length > maxLength)
    throw badRequest(`The ${what} can be at most ${maxLength} characters.`);
  return text;
};

//!----- toReply -----//
//* The same text again gives back the old reply, so repliedAt stays and it is no news for the customer
export const toReply = (oldReply: Reply | undefined, text: string): Reply =>
  oldReply?.text === text ? oldReply : { text, repliedAt: new Date() };

//!----- toShownReply -----//
//* For answer-card.js, which draws it after a change
export const toShownReply = (reply?: Reply) =>
  reply
    ? { text: reply.text, date: orderFormat.formatDate(reply.repliedAt) }
    : null;
