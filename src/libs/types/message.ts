import { ObjectId } from "mongoose";
import { MessageStatus, MessageTopic } from "../enums/message.enum.js";
import { CustomerListQuery } from "../utils/adminList.js";
import { Reply } from "./reply.js";

//* A message from a customer (memberId) or from a guest (guestName and guestEmail), never both
export interface CustomerMessage {
  _id: ObjectId;
  memberId?: ObjectId; // stays when the account is deleted
  guestName?: string;
  guestEmail?: string;
  messageTopic: MessageTopic;
  messageText: string;
  orderId?: ObjectId; // an own order of the customer
  guestOrderNumber?: string; // typed by the guest, never checked
  messageStatus: MessageStatus;
  messageReply?: Reply; // only for customers
  createdAt: Date;
  updatedAt: Date;
}

//* The checked body of the form
export interface MessageInput {
  messageTopic: MessageTopic;
  messageText: string;
}

export type GuestInput = Pick<
  CustomerMessage,
  "guestName" | "guestEmail" | "guestOrderNumber"
>;

//* What the sender gets back
export type OwnMessage = Pick<
  CustomerMessage,
  | "_id"
  | "messageTopic"
  | "messageText"
  | "orderId"
  | "guestOrderNumber"
  | "messageStatus"
  | "messageReply"
  | "createdAt"
>;

//* The address of the admin list; undefined: not filtered
export type MessageListQuery = CustomerListQuery<"status" | "topic">;

//* One message in the admin list. Name and email are missing for a guest and after the account was deleted
export interface AdminMessage extends Omit<CustomerMessage, "updatedAt"> {
  memberNick?: string;
  memberEmail?: string;
}

export interface AdminMessagePage {
  rows: AdminMessage[];
  total: number;
  page: number; // the last page if the asked one doesn't exist
  totalPages: number;
}

//* The section on the customer page
export interface CustomerMessages {
  data: AdminMessage[]; // the newest ones
  total: number;
}

//* All the admin can change
export type MessageState = Pick<
  CustomerMessage,
  "messageStatus" | "messageReply"
>;
