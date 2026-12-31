import { OrderStatus } from "../libs/enums/order.enum.js";
import { Order, OrderWithItems } from "../libs/types/order.js";
import { toChoice } from "../libs/utils/inputChecks.js";
import { ORDER_DATE_EXPR } from "../libs/utils/orderDate.js";
import { attachItems } from "../libs/utils/orderItems.js";
import { DEFAULT_PAGE_SIZE } from "../libs/utils/pagination.js";
import { VISIBLE_STATUSES, visibleOrders } from "../libs/utils/visibleOrders.js";
import OrderModel from "../schema/Order.model.js";

//* The page "My orders" of a customer. The cart and the checkout use getMyOrders in Order.service.ts
class OrderHistoryService {
  private readonly orderModel: typeof OrderModel;

  constructor() {
    this.orderModel = OrderModel;
  }

  //!----- getOrderHistory -----//
  //* One page of the paid orders, newest first. A page past the end is empty
  public async getOrderHistory(
    memberId: string,
    page: number,
    status: unknown,
  ): Promise<{ data: OrderWithItems[]; total: number }> {
    const inquiry = { memberId, orderStatus: this.toStatus(status) };

    const [orders, total] = await Promise.all([
      this.findPage(visibleOrders(inquiry), page),
      this.orderModel.countDocuments(visibleOrders(inquiry)).exec(),
    ]);
    return { data: await attachItems(orders), total };
  }

  //*     HELPERS     *//
  //!----- toStatus -----//
  //* Not sent: all statuses. Anything else must be one of the list, also an empty text (400)
  private toStatus(value: unknown): OrderStatus | undefined {
    if (value === undefined) return undefined;
    return toChoice(value, VISIBLE_STATUSES, "status") as OrderStatus;
  }

  //!----- findPage -----//
  //* _id decides between equal dates, so no order is on two pages or on none
  private async findPage(
    filter: Record<string, unknown>,
    page: number,
  ): Promise<Order[]> {
    return this.orderModel
      .aggregate<Order>([
        { $match: filter },
        { $addFields: { sortDate: ORDER_DATE_EXPR } },
        { $sort: { sortDate: -1, _id: -1 } },
        { $skip: (page - 1) * DEFAULT_PAGE_SIZE },
        { $limit: DEFAULT_PAGE_SIZE },
        { $project: { sortDate: 0 } },
      ])
      .exec();
  }
}

export default OrderHistoryService;
