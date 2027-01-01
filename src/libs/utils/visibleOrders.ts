import { shapeIntoMongooseObjectId } from "../config.js";
import { OrderStatus } from "../enums/order.enum.js";
import { AdminOrderInquiry } from "../types/order.js";

//* An order with one of these is a sale. Cancelled orders never count
export const SALE_STATUSES = [OrderStatus.PAID, OrderStatus.DELIVERED];

//* Statuses the admin and the customer can filter by
export const VISIBLE_STATUSES = [...SALE_STATUSES, OrderStatus.CANCELLED];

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
    { orderStatus: { $in: [...SALE_STATUSES] } },
    { orderStatus: OrderStatus.CANCELLED, orderPaidAt: { $exists: true } },
  ],
});
