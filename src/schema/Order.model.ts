import mongoose, { Schema } from "mongoose";
import { OrderStatus } from "../libs/enums/order.enum.js";
import { Order } from "../libs/types/order.js";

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
  },
  {
    timestamps: true,
    collection: "orders",
  },
);

const OrderModel = mongoose.model<Order>("Order", orderSchema);

export default OrderModel;
