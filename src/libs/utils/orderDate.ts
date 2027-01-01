import { Order } from "../types/order.js";
import { Period } from "./shopTime.js";

//* The date of an order: when it was paid, or its creation for old orders without orderPaidAt.
//* The same rule three times: for a loaded order, for an expression and for a filter

//!----- getOrderDate -----//
export const getOrderDate = ({
  orderPaidAt,
  createdAt,
}: Pick<Order, "orderPaidAt" | "createdAt">): Date => orderPaidAt ?? createdAt;

//* For an aggregation or an update with a pipeline
export const ORDER_DATE_EXPR = { $ifNull: ["$orderPaidAt", "$createdAt"] };

//!----- orderDateIn -----//
//* Filter for the orders of a period. Not written with ORDER_DATE_EXPR, because that can't use an index
export const orderDateIn = ({ from, to }: Period) => ({
  $or: [
    { orderPaidAt: { $gte: from, $lt: to } },
    { orderPaidAt: null, createdAt: { $gte: from, $lt: to } },
  ],
});
