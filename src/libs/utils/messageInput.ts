import { MessageTopic } from "../enums/message.enum.js";
import { T } from "../types/common.js";
import { GuestInput, MessageInput } from "../types/message.js";
import { badRequest, toChoice } from "./inputChecks.js";
import { isFilledText } from "./memberRules.js";

//* Checks the body of the contact form. Every message is shown to the sender as it is

export const MAX_MESSAGE_TEXT = 2000;
export const MAX_MESSAGE_REPLY = 2000;
export const MAX_GUEST_NAME = 50;
export const MAX_GUEST_EMAIL = 254;
export const MAX_ORDER_NUMBER = 50;

//* One plain address, like the email field of a browser, but with a dot after the @. No comma or space gets through,
//* so the link "Answer by email" can never have a second receiver
const EMAIL =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i;

//!----- toMessageInput -----//
export const toMessageInput = (raw: T): MessageInput => ({
  messageTopic: toChoice(
    raw.topic,
    Object.values(MessageTopic),
    "topic",
  ) as MessageTopic,
  messageText: toMessageText(raw.text),
});

//!----- toGuestInput -----//
//* The order number is only read for the topic ORDER
export const toGuestInput = (raw: T): GuestInput => ({
  guestName: toGuestName(raw.name),
  guestEmail: toGuestEmail(raw.email),
  guestOrderNumber:
    raw.topic === MessageTopic.ORDER
      ? toOrderNumber(raw.orderNumber)
      : undefined,
});

//!----- toMessageText -----//
const toMessageText = (value: unknown): string => {
  if (!isFilledText(value)) throw badRequest("Please write a message.");

  const text = value.trim();
  if (text.length > MAX_MESSAGE_TEXT)
    throw badRequest(
      `The message can be at most ${MAX_MESSAGE_TEXT} characters.`,
    );
  return text;
};

//!----- toOneLine -----//
const toOneLine = (text: string): string => text.trim().replace(/\s+/g, " ");

//!----- toGuestName -----//
const toGuestName = (value: unknown): string => {
  if (!isFilledText(value)) throw badRequest("Please enter your name.");

  const name = toOneLine(value);
  if (name.length > MAX_GUEST_NAME)
    throw badRequest(`The name can be at most ${MAX_GUEST_NAME} characters.`);
  return name;
};

//!----- toGuestEmail -----//
const toGuestEmail = (value: unknown): string => {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (email.length > MAX_GUEST_EMAIL || !EMAIL.test(email))
    throw badRequest("Please enter a valid email address.");
  return email;
};

//!----- toOrderNumber -----//
//* Optional; an empty text counts as not sent
const toOrderNumber = (value: unknown): string | undefined => {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string")
    throw badRequest("The order number must be text.");

  const orderNumber = toOneLine(value);
  if (orderNumber.length > MAX_ORDER_NUMBER)
    throw badRequest(
      `The order number can be at most ${MAX_ORDER_NUMBER} characters.`,
    );
  return orderNumber || undefined;
};
