import { AdminMessage } from "../types/message.js";
import { formatTopic } from "./messageList.js";
import orderFormat from "./orderFormat.js";

//* The link "Answer by email" to a guest. Every part is encoded, so a text can't add a receiver or a field

const MAX_LINK = 1900; // some email programs and browsers cut off or refuse longer ones
const NEW_LINE = "\r\n";
const QUOTE_MARK = "> ";

//!----- toMailText -----//
//* One character of the message as it is in the link; every new line starts with the quote mark
const toMailText = (char: string): string =>
  encodeURIComponent(char === "\n" ? NEW_LINE + QUOTE_MARK : char);

//!----- toQuote -----//
//* The encoded message, shortened with "..." if it is longer than the room
const toQuote = (text: string, room: number): string => {
  const chars = [...text.replace(/\r\n?/g, "\n")]; // whole characters, an emoji is never cut in two
  let quote = encodeURIComponent(QUOTE_MARK);
  for (const char of chars) {
    const next = toMailText(char);
    if (quote.length + next.length > room) return `${quote}...`;
    quote += next;
  }
  return quote;
};

//!----- buildAnswerLink -----//
export const buildAnswerLink = ({
  guestName,
  guestEmail = "",
  messageTopic,
  messageText,
  createdAt,
}: AdminMessage): string => {
  const address = encodeURIComponent(guestEmail).replace("%40", "@");
  const subject = `Your message to Underdogs (${formatTopic(messageTopic)})`;
  const start = [
    `Hello ${guestName},`,
    "",
    "",
    "",
    `On ${orderFormat.formatDate(createdAt)} you wrote:`,
    "",
  ].join(NEW_LINE);

  const link = `mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(start)}`;
  return link + toQuote(messageText, MAX_LINK - link.length);
};
