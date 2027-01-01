import { HydratedDocument } from "mongoose";
import { shapeIntoMongooseObjectId } from "../libs/config.js";
import { MessageTopic } from "../libs/enums/message.enum.js";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import { CustomerMessage, OwnMessage } from "../libs/types/message.js";
import { isRecord } from "../libs/utils/inputChecks.js";
import { toGuestInput, toMessageInput } from "../libs/utils/messageInput.js";
import { toIdOrNotFound } from "../libs/utils/objectId.js";
import { DEFAULT_PAGE_SIZE } from "../libs/utils/pagination.js";
import { visibleOrders } from "../libs/utils/visibleOrders.js";
import MessageModel from "../schema/Message.model.js";
import OrderModel from "../schema/Order.model.js";

//* All that the sender gets: never the memberId, a name or an email
const OWN_FIELDS =
  "messageTopic messageText orderId guestOrderNumber messageStatus messageReply createdAt";

//* Messages in the store: writing one, and the page "my messages". The admin's part is in AdminMessage.service.ts
class MessageService {
  private readonly messageModel: typeof MessageModel;
  private readonly orderModel: typeof OrderModel;

  constructor() {
    this.messageModel = MessageModel;
    this.orderModel = OrderModel;
  }

  //!----- createMemberMessage -----//
  //* A name or email in the body is ignored
  public async createMemberMessage(
    memberId: string,
    body: unknown,
  ): Promise<OwnMessage> {
    const raw = this.toRaw(body);
    const input = toMessageInput(raw);
    const orderId = await this.findOwnOrderId(memberId, raw);
    return this.saveMessage({
      ...input,
      orderId,
      memberId: shapeIntoMongooseObjectId(memberId),
    });
  }

  //!----- createGuestMessage -----//
  public async createGuestMessage(body: unknown): Promise<OwnMessage> {
    const raw = this.toRaw(body);
    return this.saveMessage({ ...toMessageInput(raw), ...toGuestInput(raw) });
  }

  //!----- getMyMessages -----//
  //* One page, newest first. A page past the end is empty. A guest's message has no memberId, so it is never here
  public async getMyMessages(
    id: string,
    page: number,
  ): Promise<{ data: OwnMessage[]; total: number }> {
    const memberId = shapeIntoMongooseObjectId(id);
    const [data, total] = await Promise.all([
      this.messageModel
        .find({ memberId })
        .select(OWN_FIELDS)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * DEFAULT_PAGE_SIZE)
        .limit(DEFAULT_PAGE_SIZE)
        .lean<OwnMessage[]>()
        .exec(),
      this.messageModel.countDocuments({ memberId }).exec(),
    ]);
    return { data, total };
  }

  //*     HELPERS     *//
  //!----- toRaw -----//
  private toRaw(body: unknown): T {
    return isRecord(body) ? body : {};
  }

  //!----- findOwnOrderId -----//
  //* Optional, and only for the topic ORDER. The same 404 for an unknown order, someone else's and a cart
  private async findOwnOrderId(
    memberId: string,
    { topic, orderId }: T,
  ): Promise<CustomerMessage["orderId"]> {
    if (topic !== MessageTopic.ORDER || !orderId) return undefined;

    const order = await this.orderModel
      .exists({ ...visibleOrders({ memberId }), _id: toIdOrNotFound(orderId) })
      .exec();
    if (!order) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return toIdOrNotFound(orderId);
  }

  //!----- saveMessage -----//
  private async saveMessage(
    fields: Partial<CustomerMessage>,
  ): Promise<OwnMessage> {
    const message = await this.messageModel.create(fields);
    return this.toOwnMessage(message);
  }

  //!----- toOwnMessage -----//
  private toOwnMessage(message: HydratedDocument<CustomerMessage>): OwnMessage {
    const { memberId, guestName, guestEmail, updatedAt, __v, ...own } =
      message.toObject();
    return own;
  }
}

export default MessageService;
