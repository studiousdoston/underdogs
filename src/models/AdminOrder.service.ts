import mongoose, { ClientSession } from "mongoose";
import { OrderStatus } from "../libs/enums/order.enum.js";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { shapeIntoMongooseObjectId } from "../libs/config.js";
import { ToDeliver } from "../libs/types/home.js";
import {
  AdminOrder,
  AdminOrderInquiry,
  Order,
  OrderItem,
  OrderStatusCounts,
} from "../libs/types/order.js";
import { toOrderObjectId } from "../libs/utils/objectId.js";
import { ORDER_AMOUNT_EXPR } from "../libs/utils/orderAmount.js";
import { ORDER_DATE_EXPR } from "../libs/utils/orderDate.js";
import { attachItems } from "../libs/utils/orderItems.js";
import { SALE_STATUSES, visibleOrders } from "../libs/utils/visibleOrders.js";
import MemberModel from "../schema/Member.model.js";
import OrderModel from "../schema/Order.model.js";
import OrderItemModel from "../schema/OrderItem.model.js";
import StockService from "./Stock.service.js";

const ONLY_PREPARING = "Only orders being prepared can be changed";
const CHOOSE_NEW_STATUS = "orderStatus must be DELIVERED or CANCELLED";

//* Statuses an admin can move a PAID order to
const NEW_STATUSES = [OrderStatus.DELIVERED, OrderStatus.CANCELLED] as const;

//* Newest payment first; older paid orders without orderPaidAt come after, by createdAt
const NEWEST_FIRST = { orderPaidAt: -1, createdAt: -1, _id: -1 } as const;

class AdminOrderService {
  private readonly orderModel: typeof OrderModel;
  private readonly orderItemModel: typeof OrderItemModel;
  private readonly memberModel: typeof MemberModel;
  private readonly stockService: StockService;

  constructor() {
    this.orderModel = OrderModel;
    this.orderItemModel = OrderItemModel;
    this.memberModel = MemberModel;
    this.stockService = new StockService();
  }

  //* ------- LIST --------

  //!----- getAllOrders -----//
  //* One page of orders with items and nick, the total for this filter, and counts per status
  public async getAllOrders(
    inquiry: AdminOrderInquiry,
  ): Promise<{ data: AdminOrder[]; total: number; counts: OrderStatusCounts }> {
    const filter = visibleOrders(inquiry);

    const [orders, total, counts] = await Promise.all([
      this.findOrdersPage(filter, inquiry),
      this.orderModel.countDocuments(filter).exec(),
      this.countByStatus(inquiry.memberId),
    ]);
    const data = await this.attachItemsAndNicks(orders);

    return { data, total, counts };
  }

  //!----- findPageOfOrder -----//
  //* The page of a customer's list that has this order; 1 if it isn't in the list
  public async findPageOfOrder(
    { memberId, limit }: AdminOrderInquiry & { memberId: string },
    orderId: string,
  ): Promise<number> {
    const orders = await this.orderModel
      .find(visibleOrders({ memberId }))
      .select("_id")
      .sort(NEWEST_FIRST)
      .lean()
      .exec();
    const place = orders.findIndex(({ _id }) => String(_id) === orderId);
    return Math.floor(Math.max(place, 0) / limit) + 1;
  }

  //!----- getTotalSpent -----//
  //* Products + shipping of the customer's PAID and DELIVERED orders; cancelled ones don't count
  public async getTotalSpent(memberId: string): Promise<number> {
    const [result] = await this.orderModel
      .aggregate<{ total: number }>([
        {
          $match: {
            memberId: shapeIntoMongooseObjectId(memberId),
            orderStatus: { $in: [...SALE_STATUSES] },
          },
        },
        {
          $group: {
            _id: null,
            total: { $sum: ORDER_AMOUNT_EXPR },
          },
        },
      ])
      .exec();
    return result?.total ?? 0;
  }

  //!----- getToDeliver -----//
  //* For the admin home: the PAID orders and the date of the oldest one
  public async getToDeliver(): Promise<ToDeliver> {
    const [result] = await this.orderModel
      .aggregate<ToDeliver>([
        { $match: { orderStatus: OrderStatus.PAID } },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            oldest: { $min: ORDER_DATE_EXPR },
          },
        },
      ])
      .exec();
    return { count: result?.count ?? 0, oldest: result?.oldest ?? null };
  }

  //!----- findOrdersPage -----//
  private async findOrdersPage(
    filter: Record<string, unknown>,
    { page, limit }: AdminOrderInquiry,
  ): Promise<Order[]> {
    return this.orderModel
      .find(filter)
      .sort(NEWEST_FIRST)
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
        { $match: visibleOrders({ memberId }) },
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
    const [ordersWithItems, nicks] = await Promise.all([
      attachItems(orders),
      this.findMemberNicks(orders),
    ]);

    return ordersWithItems.map((order) => ({
      ...order,
      memberNick: nicks.get(order.memberId.toString()) ?? null,
    }));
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
  //* Older orders have no orderPaidAt: they get their createdAt, else visibleOrders() would hide them once cancelled.
  //* orderStatusChangedAt is news for the customer (NewsService)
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
              orderPaidAt: ORDER_DATE_EXPR,
              orderStatusChangedAt: new Date(),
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
  //* Gives one item's stock back; a missing product, color or size is logged and skipped
  private async restoreStock(
    item: OrderItem,
    session: ClientSession,
  ): Promise<void> {
    const returned = await this.stockService.returnStock(item, session);
    if (!returned) {
      console.log(
        `restoreStock: ${item.itemType} ${item.productId} color ${item.itemColor ?? "(first)"} size ${item.itemSize} not found, stock not returned`,
      );
    }
  }
}

export default AdminOrderService;
