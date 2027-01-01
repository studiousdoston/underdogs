import { MessageStatus, MessageTopic } from "../enums/message.enum.js";
import { MessageListQuery } from "../types/message.js";
import { buildUrl, ConditionFilter, customerListUrl } from "./adminList.js";

//* The admin list of messages: its address, its filters and the links to it

export const MESSAGES_PATH = "/admin/message/all";

const TOPIC_NAMES: Record<MessageTopic, string> = {
  [MessageTopic.ORDER]: "Order",
  [MessageTopic.PRODUCT]: "Product",
  [MessageTopic.ACCOUNT]: "Account",
  [MessageTopic.OTHER]: "Other",
};

//* The number in the menu and on the admin home, and the list behind it
export const NEW_MESSAGES_QUERY: MessageListQuery = { status: "new", page: 1 };

export const MESSAGE_FILTERS: ConditionFilter<"status" | "topic">[] = [
  {
    name: "status",
    label: "Status",
    choices: [
      {
        value: "new",
        name: "New",
        condition: { messageStatus: MessageStatus.NEW },
      },
      {
        value: "answered",
        name: "Answered",
        condition: { messageStatus: MessageStatus.ANSWERED },
      },
    ],
  },
  {
    name: "topic",
    label: "Topic",
    choices: Object.values(MessageTopic).map((topic) => ({
      value: topic.toLowerCase(),
      name: TOPIC_NAMES[topic],
      condition: { messageTopic: topic },
    })),
  },
];

//!----- formatTopic -----//
export const formatTopic = (topic: MessageTopic): string => TOPIC_NAMES[topic];

//!----- buildMessagesUrl -----//
export const buildMessagesUrl = (query: MessageListQuery): string =>
  buildUrl(MESSAGES_PATH, query);

//!----- customerMessagesUrl -----//
//* All messages of one customer; with a messageId the browser jumps to this message
export const customerMessagesUrl = (
  memberId: unknown,
  messageId?: unknown,
): string =>
  customerListUrl(
    MESSAGES_PATH,
    memberId,
    messageId ? `message-${messageId}` : undefined,
  );
