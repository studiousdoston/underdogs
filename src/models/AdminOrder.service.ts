import mongoose, { ClientSession, UpdateWriteOpResult } from "mongoose";
import { AccessorySize } from "../libs/enums/accessory.enum.js";
import { ClothSize } from "../libs/enums/cloth.enum.js";
import { ItemType, OrderStatus } from "../libs/enums/order.enum.js";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { shapeIntoMongooseObjectId } from "../libs/config.js";
import {
  AdminOrder,
  AdminOrderInquiry,
  Order,
  OrderItem,
  OrderStatusCounts,
} from "../libs/types/order.js";
import { toOrderObjectId } from "../libs/utils/objectId.js";
import AccessoryModel from "../schema/Accessory.model.js";
import ClothModel from "../schema/Cloth.model.js";
import MemberModel from "../schema/Member.model.js";
import OrderModel from "../schema/Order.model.js";
import OrderItemModel from "../schema/OrderItem.model.js";

const ONLY_PREPARING = "Only orders being prepared can be changed";
const CHOOSE_NEW_STATUS = "orderStatus must be DELIVERED or CANCELLED";

//* Statuses an admin can move a PAID order to
const NEW_STATUSES = [OrderStatus.DELIVERED, OrderStatus.CANCELLED] as const;

//!----- visibleOrders -----//
//* Orders the admin sees: never carts, and no CANCELLED orders that were never paid.
//* With a memberId only this customer's; it becomes an ObjectId, because aggregate() doesn't cast strings.
//* A new object each call, because Mongoose casts filters in place.
const visibleOrders = (memberId?: string): Record<string, unknown> => ({
  ...(memberId && { memberId: shapeIntoMongooseObjectId(memberId) }),
  $or: [
    { orderStatus: { $in: [OrderStatus.PAID, OrderStatus.DELIVERED] } },
    { orderStatus: OrderStatus.CANCELLED, orderPaidAt: { $exists: true } },
  ],
});

class AdminOrderService {
  private readonly orderModel: typeof OrderModel;
  private readonly orderItemModel: typeof OrderItemModel;
  private readonly memberModel: typeof MemberModel;
  private readonly clothModel: typeof ClothModel;
  private readonly accessoryModel: typeof AccessoryModel;

  constructor() {
    this.orderModel = OrderModel;
    this.orderItemModel = OrderItemModel;
    this.memberModel = MemberModel;
    this.clothModel = ClothModel;
    this.accessoryModel = AccessoryModel;
  }

  //* ------- LIST --------

  //!----- getAllOrders -----//
  //* One page of orders with items and nick, the total for this filter, and counts per status
  public async getAllOrders(
    inquiry: AdminOrderInquiry,
  ): Promise<{ data: AdminOrder[]; total: number; counts: OrderStatusCounts }> {
    const filter = this.buildListFilter(inquiry);

    const [orders, total, counts] = await Promise.all([
      this.findOrdersPage(filter, inquiry),
      this.orderModel.countDocuments(filter).exec(),
      this.countByStatus(inquiry.memberId),
    ]);
    const data = await this.attachItemsAndNicks(orders);

    return { data, total, counts };
  }

  //!----- getTotalSpent -----//
  //* Products + shipping of the customer's PAID and DELIVERED orders; cancelled ones don't count
  public async getTotalSpent(memberId: string): Promise<number> {
    const [result] = await this.orderModel
      .aggregate<{ total: number }>([
        {
          $match: {
            memberId: shapeIntoMongooseObjectId(memberId),
            orderStatus: { $in: [OrderStatus.PAID, OrderStatus.DELIVERED] },
          },
        },
        {
          $group: {
            _id: null,
            total: { $sum: { $add: ["$orderTotal", "$orderDelivery"] } },
          },
        },
      ])
      .exec();
    return result?.total ?? 0;
  }

  //!----- getCustomerNick -----//
  //* For the title of the filtered list, also without orders; null if the member is gone
  public async getCustomerNick(memberId: string): Promise<string | null> {
    const member = await this.memberModel
      .findById(shapeIntoMongooseObjectId(memberId))
      .select("memberNick")
      .lean()
      .exec();
    return member?.memberNick ?? null;
  }

  //!----- buildListFilter -----//
  //* Visible orders, narrowed to one customer or one status when the admin picked a filter
  private buildListFilter({
    orderStatus,
    memberId,
  }: AdminOrderInquiry): Record<string, unknown> {
    if (!orderStatus) return visibleOrders(memberId);
    return { $and: [visibleOrders(memberId), { orderStatus }] };
  }

  //!----- findOrdersPage -----//
  //* Newest payment first; older paid orders without orderPaidAt come after, by createdAt
  private async findOrdersPage(
    filter: Record<string, unknown>,
    { page, limit }: AdminOrderInquiry,
  ): Promise<Order[]> {
    return this.orderModel
      .find(filter)
      .sort({ orderPaidAt: -1, createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean()
      .exec();
  }

  //!----- countByStatus -----//
  //* Visible orders per status, for the filter buttons; 0 for a status with no orders
  private async countByStatus(memberId?: string): Promise<OrderStatusCounts> {
    const groups = await this.orderModel
      .aggregate<{ _id: keyof OrderStatusCounts; count: number }>([
        { $match: visibleOrders(memberId) },
        { $group: { _id: "$orderStatus", count: { $sum: 1 } } },
      ])
      .exec();

    const counts: OrderStatusCounts = {
      [OrderStatus.PAID]: 0,
      [OrderStatus.DELIVERED]: 0,
      [OrderStatus.CANCELLED]: 0,
    };
    for (const group of groups) counts[group._id] = group.count;
    return counts;
  }

  //!----- attachItemsAndNicks -----//
  //* Adds each order's items and its customer's memberNick (null if the member is gone)
  private async attachItemsAndNicks(orders: Order[]): Promise<AdminOrder[]> {
    const [items, nicks] = await Promise.all([
      this.findItemsOf(orders),
      this.findMemberNicks(orders),
    ]);

    return orders.map((order) => ({
      ...order,
      items: items.filter((i) => i.orderId.toString() === order._id.toString()),
      memberNick: nicks.get(order.memberId.toString()) ?? null,
    }));
  }

  //!----- findItemsOf -----//
  private async findItemsOf(orders: Order[]): Promise<OrderItem[]> {
    return this.orderItemModel
      .find({ orderId: { $in: orders.map((o) => o._id) } })
      .lean()
      .exec();
  }

  //!----- findMemberNicks -----//
  //* memberId -> memberNick; loads only memberNick, never the password or other fields
  private async findMemberNicks(orders: Order[]): Promise<Map<string, string>> {
    const members = await this.memberModel
      .find({ _id: { $in: orders.map((o) => o.memberId) } })
      .select("memberNick")
      .lean()
      .exec();
    return new Map(members.map((m) => [m._id.toString(), m.memberNick]));
  }

  //* ------- STATUS --------

  //!----- updateOrderStatus -----//
  //* PAID -> DELIVERED, or PAID -> CANCELLED with the stock returned; returns the updated order
  public async updateOrderStatus(
    orderId: string,
    orderStatus: unknown,
  ): Promise<Order> {
    const orderObjectId = toOrderObjectId(orderId);
    const newStatus = this.toNewStatus(orderStatus);

    if (newStatus === OrderStatus.DELIVERED) {
      return this.markPaidOrderAs(orderObjectId, newStatus);
    }
    return this.cancelPaidOrder(orderObjectId);
  }

  //!----- toNewStatus -----//
  //* Accepts only DELIVERED or CANCELLED; anything else is a 400
  private toNewStatus(value: unknown): (typeof NEW_STATUSES)[number] {
    const status = NEW_STATUSES.find((s) => s === value);
    if (!status) throw new Errors(HttpCode.BAD_REQUEST, CHOOSE_NEW_STATUS);
    return status;
  }

  //!----- cancelPaidOrder -----//
  //* One transaction: PAID -> CANCELLED, then every item's stock goes back
  private async cancelPaidOrder(orderId: Order["_id"]): Promise<Order> {
    return mongoose.connection.transaction(async (session) => {
      const order = await this.markPaidOrderAs(
        orderId,
        OrderStatus.CANCELLED,
        session,
      );
      const items = await this.orderItemModel
        .find({ orderId })
        .session(session)
        .lean()
        .exec();

      for (const item of items) {
        await this.restoreStock(item, session);
      }

      return order;
    });
  }

  //!----- markPaidOrderAs -----//
  //* The PAID check is part of the update, so two clicks at once can't both change the order.
  //* Older orders have no orderPaidAt: they get their createdAt, else visibleOrders() would hide them once cancelled
  private async markPaidOrderAs(
    orderId: Order["_id"],
    orderStatus: OrderStatus,
    session?: ClientSession,
  ): Promise<Order> {
    const order = await this.orderModel
      .findOneAndUpdate(
        { _id: orderId, orderStatus: OrderStatus.PAID },
        [
          {
            $set: {
              orderStatus,
              orderPaidAt: { $ifNull: ["$orderPaidAt", "$createdAt"] },
            },
          },
        ],
        { returnDocument: "after", updatePipeline: true, session },
      )
      .lean()
      .exec();
    if (order) return order;

    throw await this.notChangeableError(orderId, session);
  }

  //!----- notChangeableError -----//
  //* 404 if the order doesn't exist, 400 if it exists but isn't PAID
  private async notChangeableError(
    orderId: Order["_id"],
    session?: ClientSession,
  ): Promise<Errors> {
    const exists = await this.orderModel
      .exists({ _id: orderId })
      .session(session ?? null)
      .exec();
    return exists
      ? new Errors(HttpCode.BAD_REQUEST, ONLY_PREPARING)
      : new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
  }

  //!----- restoreStock -----//
  //* Gives one item's stock back; a missing product or size is logged and skipped
  private async restoreStock(
    item: OrderItem,
    session: ClientSession,
  ): Promise<void> {
    const result =
      item.itemType === ItemType.CLOTH
        ? await this.restoreClothStock(item, session)
        : await this.restoreAccessoryStock(item, session);

    if (result.matchedCount === 0) {
      console.log(
        `restoreStock: ${item.itemType} ${item.productId} size ${item.itemSize} not found, stock not returned`,
      );
    }
  }

  //!----- restoreClothStock -----//
  //* Reverse of reduceClothStock; matches the cloth whatever its status is now
  private async restoreClothStock(
    item: OrderItem,
    session: ClientSession,
  ): Promise<UpdateWriteOpResult> {
    return this.clothModel
      .updateOne(
        {
          _id: item.productId,
          "clothVariants.size": item.itemSize as unknown as ClothSize,
        },
        {
          $inc: {
            clothSoldNum: -item.itemQuantity,
            "clothVariants.$.stock": item.itemQuantity,
          },
        },
        { session },
      )
      .exec();
  }

  //!----- restoreAccessoryStock -----//
  //* Reverse of reduceAccessoryStock; matches the accessory whatever its status is now
  private async restoreAccessoryStock(
    item: OrderItem,
    session: ClientSession,
  ): Promise<UpdateWriteOpResult> {
    return this.accessoryModel
      .updateOne(
        {
          _id: item.productId,
          "accessoryVariants.size": item.itemSize as unknown as AccessorySize,
        },
        {
          $inc: {
            accessorySoldNum: -item.itemQuantity,
            "accessoryVariants.$.stock": item.itemQuantity,
          },
        },
        { session },
      )
      .exec();
  }
}

export default AdminOrderService;
