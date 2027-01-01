import mongoose, { Schema } from "mongoose";
import { ItemType, ItemSize } from "../libs/enums/order.enum.js";
import { ProductColor } from "../libs/enums/product.enum.js";
import { OrderItem } from "../libs/types/order.js";

const orderItemSchema = new Schema<OrderItem>(
  {
    orderId: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      required: true,
    },
    productId: {
      type: Schema.Types.ObjectId, //* CAN REF to accessory or cloth
      required: true,
    },
    itemType: {
      type: String,
      enum: Object.values(ItemType),
      required: true,
    },
    //* Not required: order items from before the colors have none
    itemColor: {
      type: String,
      enum: Object.values(ProductColor),
      required: false,
    },
    itemSize: {
      type: String,
      enum: Object.values(ItemSize),
      required: true,
    },
    itemQuantity: {
      type: Number,
      required: true,
      min: 1,
    },
    itemPriceAtPurchase: {
      type: Number,
      required: true,
      min: 0,
    },
    itemOriginalPrice: {
      type: Number,
      min: 0,
      required: false,
    },
    itemDiscount: {
      type: Number,
      min: 0,
      max: 90,
      required: false,
    },
    itemImage: {
      type: String,
      required: false,
    },
    itemName: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: "order_items",
  },
);

//* The items of an order
orderItemSchema.index({ orderId: 1 });

const OrderItemModel = mongoose.model<OrderItem>("OrderItem", orderItemSchema);

export default OrderItemModel;
