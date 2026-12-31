import OrderItemModel from "../../schema/OrderItem.model.js";
import { Order, OrderWithItems } from "../types/order.js";

//!----- attachItems -----//
//* Adds the items to each order, with one query for all orders
export const attachItems = async (
  orders: Order[],
): Promise<OrderWithItems[]> => {
  const items = await OrderItemModel.find({
    orderId: { $in: orders.map(({ _id }) => _id) },
  })
    .lean()
    .exec();

  return orders.map((order) => ({
    ...order,
    items: items.filter((i) => i.orderId.toString() === order._id.toString()),
  }));
};
