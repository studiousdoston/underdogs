import mongoose, { Schema } from "mongoose";
import { MessageStatus, MessageTopic } from "../libs/enums/message.enum.js";
import { CustomerMessage } from "../libs/types/message.js";
import {
  MAX_GUEST_EMAIL,
  MAX_GUEST_NAME,
  MAX_MESSAGE_REPLY,
  MAX_MESSAGE_TEXT,
  MAX_ORDER_NUMBER,
} from "../libs/utils/messageInput.js";
import { buildReplySchema } from "../libs/utils/reply.js";

//!----- isGuest -----//
function isGuest(this: CustomerMessage): boolean {
  return !this.memberId;
}

const messageSchema = new Schema<CustomerMessage>(
  {
    //* Missing for a guest. Name and email of a customer are never saved here, they are read from the account
    memberId: { type: Schema.Types.ObjectId, ref: "Member" },
    guestName: { type: String, maxlength: MAX_GUEST_NAME, required: isGuest },
    guestEmail: { type: String, maxlength: MAX_GUEST_EMAIL, required: isGuest },
    messageTopic: {
      type: String,
      enum: Object.values(MessageTopic),
      required: true,
    },
    messageText: { type: String, required: true, maxlength: MAX_MESSAGE_TEXT },
    orderId: { type: Schema.Types.ObjectId, ref: "Order" },
    guestOrderNumber: { type: String, maxlength: MAX_ORDER_NUMBER },
    messageStatus: {
      type: String,
      enum: Object.values(MessageStatus),
      default: MessageStatus.NEW,
      required: true,
    },
    messageReply: { type: buildReplySchema(MAX_MESSAGE_REPLY) },
  },
  {
    timestamps: true,
    collection: "messages",
  },
);

//* My messages, and the messages of one customer for the admin, newest first
messageSchema.index({ memberId: 1, createdAt: -1, _id: -1 });
//* News of a member: is there an answer after a date
messageSchema.index({ memberId: 1, "messageReply.repliedAt": 1 });
//* The number in the admin menu, and the list of new messages
messageSchema.index({ messageStatus: 1, createdAt: -1, _id: -1 });
//* The admin list without a filter
messageSchema.index({ createdAt: -1, _id: -1 });

const MessageModel = mongoose.model<CustomerMessage>("Message", messageSchema);

export default MessageModel;
