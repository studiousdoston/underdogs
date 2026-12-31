import { shapeIntoMongooseObjectId } from "../config.js";
import { OrderStatus } from "../enums/order.enum.js";
import { AdminOrderInquiry } from "../types/order.js";

//* Statuses the admin and the customer can filter by
export const VISIBLE_STATUSES = [
  OrderStatus.PAID,
  OrderStatus.DELIVERED,
  OrderStatus.CANCELLED,
];

//!----- visibleOrders -----//
//* The orders that the admin and the customer (My orders) see: never carts, and no CANCELLED orders that
//* were never paid. Narrowed to one customer or one status if they are given.
//* memberId becomes an ObjectId, because aggregate() doesn't cast strings.
//* A new object each call, because Mongoose casts filters in place.
export const visibleOrders = ({
  memberId,
  orderStatus,
}: Pick<AdminOrderInquiry, "memberId" | "orderStatus"> = {}): Record<
  string,
  unknown
> => ({
  ...(memberId && { memberId: shapeIntoMongooseObjectId(memberId) }),
  ...(orderStatus && { orderStatus }),
  $or: [
    { orderStatus: { $in: [OrderStatus.PAID, OrderStatus.DELIVERED] } },
    { orderStatus: OrderStatus.CANCELLED, orderPaidAt: { $exists: true } },
  ],
});
