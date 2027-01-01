import { UpdateQuery } from "mongoose";
import { shapeIntoMongooseObjectId } from "../libs/config.js";
import { MessageStatus } from "../libs/enums/message.enum.js";
import Errors, { HttpCode } from "../libs/Errors.js";
import {
  AdminMessage,
  AdminMessagePage,
  CustomerMessage,
  CustomerMessages,
  MessageListQuery,
  MessageState,
} from "../libs/types/message.js";
import { Condition, toListConditions } from "../libs/utils/adminList.js";
import {
  customerStages,
  findCustomerIds,
} from "../libs/utils/customerLookup.js";
import { badRequest } from "../libs/utils/inputChecks.js";
import { MAX_MESSAGE_REPLY } from "../libs/utils/messageInput.js";
import { MESSAGE_FILTERS, NEW_MESSAGES_QUERY } from "../libs/utils/messageList.js";
import { isObjectIdText } from "../libs/utils/objectId.js";
import { DEFAULT_PAGE_SIZE, findPage } from "../libs/utils/pagination.js";
import { toReply, toReplyText } from "../libs/utils/reply.js";
import { containsText } from "../libs/utils/searchText.js";
import MemberModel from "../schema/Member.model.js";
import MessageModel from "../schema/Message.model.js";

const NEWEST_MESSAGES = 3;
const MESSAGE_GONE = "This message doesn't exist any more.";
const WRONG_ANSWERED = "Please choose if the message is answered or new.";
const NO_ACCOUNT =
  "There is no account that could read an answer here. Please reload the page.";
const HAS_ACCOUNT =
  "Please write the answer to a customer here. Then the message is marked as answered.";

//* The messages for the admin, who answers and deletes them. The message itself is never changed
class AdminMessageService {
  private readonly messageModel: typeof MessageModel;
  private readonly memberModel: typeof MemberModel;

  constructor() {
    this.messageModel = MessageModel;
    this.memberModel = MemberModel;
  }

  //!----- getMessages -----//
  //* One page of the list, newest first. A page past the end gives the last page
  public async getMessages(query: MessageListQuery): Promise<AdminMessagePage> {
    const filter = await this.toFilter(query);
    const total = await this.messageModel.countDocuments(filter).exec();
    const { page, totalPages } = findPage(total, query.page);

    const skip = (page - 1) * DEFAULT_PAGE_SIZE;
    const rows = await this.findRows(filter, skip, DEFAULT_PAGE_SIZE);
    return { rows, total, page, totalPages };
  }

  //!----- getCustomerMessages -----//
  //* For the customer page
  public async getCustomerMessages(
    memberId: string,
  ): Promise<CustomerMessages> {
    const filter = await this.toFilter({ memberId, page: 1 });
    const [data, total] = await Promise.all([
      this.findRows(filter, 0, NEWEST_MESSAGES),
      this.messageModel.countDocuments(filter).exec(),
    ]);
    return { data, total };
  }

  //!----- countNewMessages -----//
  //* For the menu and the admin home: the same filter as the list behind the number
  public async countNewMessages(): Promise<number> {
    const filter = await this.toFilter(NEW_MESSAGES_QUERY);
    return this.messageModel.countDocuments(filter).exec();
  }

  //!----- saveReply -----//
  //* A new answer or a changed one. The same text again is no change
  public async saveReply(id: unknown, rawText: unknown): Promise<MessageState> {
    const text = toReplyText(rawText, MAX_MESSAGE_REPLY, "answer");
    const message = await this.findMessage(id);
    if (!(await this.hasAccount(message))) throw badRequest(NO_ACCOUNT);

    const messageReply = toReply(message.messageReply, text);
    if (messageReply === message.messageReply) return message;
    return this.updateMessage(message._id, {
      $set: { messageReply, messageStatus: MessageStatus.ANSWERED },
    });
  }

  //!----- deleteReply -----//
  //* The message is new again. Nothing is written if there is no answer
  public async deleteReply(id: unknown): Promise<MessageState> {
    const message = await this.findMessage(id);
    if (!message.messageReply) return message;
    return this.updateMessage(message._id, {
      $unset: { messageReply: "" },
      $set: { messageStatus: MessageStatus.NEW },
    });
  }

  //!----- setAnswered -----//
  //* Only without an account (guests and former customers): a customer gets an answer instead
  public async setAnswered(
    id: unknown,
    isAnswered: unknown,
  ): Promise<MessageState> {
    if (typeof isAnswered !== "boolean") throw badRequest(WRONG_ANSWERED);
    const message = await this.findMessage(id);
    if (await this.hasAccount(message)) throw badRequest(HAS_ACCOUNT);

    return this.updateMessage(message._id, {
      $set: {
        messageStatus: isAnswered ? MessageStatus.ANSWERED : MessageStatus.NEW,
      },
    });
  }

  //!----- deleteMessage -----//
  //* Also gone from the customer's messages in the store
  public async deleteMessage(id: unknown): Promise<void> {
    if (!isObjectIdText(id)) throw this.messageGone();
    const { deletedCount } = await this.messageModel
      .deleteOne({ _id: shapeIntoMongooseObjectId(id) })
      .exec();
    if (deletedCount === 0) throw this.messageGone();
  }

  //*     HELPERS     *//
  //!----- findRows -----//
  //* Newest first, with name and email of the customer
  private async findRows(
    filter: Condition,
    skip: number,
    limit: number,
  ): Promise<AdminMessage[]> {
    return this.messageModel
      .aggregate<AdminMessage>([
        { $match: filter },
        { $sort: { createdAt: -1, _id: -1 } },
        { $skip: skip },
        { $limit: limit },
        ...customerStages(["memberNick", "memberEmail"]),
        { $unset: ["updatedAt", "__v"] },
      ])
      .exec();
  }

  //!----- toFilter -----//
  //* The search looks in the text, and in name and email of guests and customers
  private async toFilter(query: MessageListQuery): Promise<Condition> {
    const conditions = toListConditions(query, MESSAGE_FILTERS);
    if (!query.search) return conditions;

    const text = containsText(query.search);
    const memberIds = await findCustomerIds(query.search, [
      "memberNick",
      "memberEmail",
    ]);
    return {
      ...conditions,
      $or: [
        { messageText: text },
        { guestName: text },
        { guestEmail: text },
        { memberId: { $in: memberIds } },
      ],
    };
  }

  //!----- hasAccount -----//
  //* false for a guest and for a customer who deleted the account
  private async hasAccount({ memberId }: CustomerMessage): Promise<boolean> {
    if (!memberId) return false;
    const member = await this.memberModel.exists({ _id: memberId }).exec();
    return member !== null;
  }

  //!----- findMessage -----//
  private async findMessage(id: unknown): Promise<CustomerMessage> {
    if (!isObjectIdText(id)) throw this.messageGone();
    const message = await this.messageModel
      .findById(id)
      .lean<CustomerMessage>()
      .exec();
    if (!message) throw this.messageGone();
    return message;
  }

  //!----- updateMessage -----//
  //* updatedAt stays. The message may have been deleted in another tab since it was read
  private async updateMessage(
    _id: CustomerMessage["_id"],
    change: UpdateQuery<CustomerMessage>,
  ): Promise<MessageState> {
    const message = await this.messageModel
      .findByIdAndUpdate(_id, change, {
        returnDocument: "after",
        runValidators: true,
        timestamps: false,
      })
      .lean<CustomerMessage>()
      .exec();
    if (!message) throw this.messageGone();
    return message;
  }

  //!----- messageGone -----//
  private messageGone(): Errors {
    return new Errors(HttpCode.NOT_FOUND, MESSAGE_GONE);
  }
}

export default AdminMessageService;
