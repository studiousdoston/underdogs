import { Order } from "../types/order.js";

//* What the customer paid: products + shipping.
//* The same rule twice, for a loaded order and for the database

//!----- orderGrandTotal -----//
export const orderGrandTotal = ({
  orderTotal,
  orderDelivery,
}: Pick<Order, "orderTotal" | "orderDelivery">): number =>
  orderTotal + orderDelivery;

//* For an aggregation
export const ORDER_AMOUNT_EXPR = { $add: ["$orderTotal", "$orderDelivery"] };
