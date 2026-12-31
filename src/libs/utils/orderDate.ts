import { Order } from "../types/order.js";

//* The date of an order: when it was paid, or its creation for old orders without orderPaidAt.
//* The same rule twice, for a loaded order and for the database

//!----- getOrderDate -----//
export const getOrderDate = ({
  orderPaidAt,
  createdAt,
}: Pick<Order, "orderPaidAt" | "createdAt">): Date => orderPaidAt ?? createdAt;

//* For an aggregation or an update with a pipeline
export const ORDER_DATE_EXPR = { $ifNull: ["$orderPaidAt", "$createdAt"] };
