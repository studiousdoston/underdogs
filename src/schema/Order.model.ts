import mongoose, { Schema } from "mongoose";
import { COUNTRY_CODES } from "../libs/enums/country.enum.js";
import { OrderStatus } from "../libs/enums/order.enum.js";
import { Order, OrderAddress } from "../libs/types/order.js";

//* Copy of the member's address at payment time; no _id of its own
const orderAddressSchema = new Schema<OrderAddress>(
  {
    country: { type: String, enum: COUNTRY_CODES, required: false },
    postalCode: { type: String, required: false },
    address: { type: String, required: true },
    addressDetail: { type: String, required: false },
    city: { type: String, required: false },
    region: { type: String, required: false },
  },
  { _id: false },
);

const orderSchema = new Schema<Order>(
  {
    memberId: {
      type: Schema.Types.ObjectId,
      ref: "Member",
      required: [true, "memberId is required"],
    },
    orderStatus: {
      type: String,
      enum: Object.values(OrderStatus), //OrderStates
      required: true,
      default: OrderStatus.IN_CART,
    },
    orderTotal: {
      type: Number,
      required: true,
      min: 0,
    },
    orderDelivery: {
      type: Number,
      required: true,
      min: 0,
    },
    orderLocation: {
      type: String,
      required: false,
    },
    orderAddress: {
      type: orderAddressSchema,
      required: false,
    },
    orderPaidAt: {
      type: Date,
      required: false,
    },
    //* Only the admin's change (DELIVERED or CANCELLED), never something the customer does
    orderStatusChangedAt: {
      type: Date,
      required: false,
    },
  },
  {
    timestamps: true,
    collection: "orders",
  },
);

//* News of a member: was an order changed by the admin after a date
orderSchema.index({ memberId: 1, orderStatusChangedAt: 1 });

//* Sales of a period and the orders to deliver; createdAt for old orders without orderPaidAt
orderSchema.index({ orderStatus: 1, orderPaidAt: 1, createdAt: 1 });

const OrderModel = mongoose.model<Order>("Order", orderSchema);

export default OrderModel;
