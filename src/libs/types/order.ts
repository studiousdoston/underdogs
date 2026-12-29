import { ObjectId } from "mongoose";
import { ItemSize, ItemType, OrderStatus } from "../enums/order.enum.js";

export interface OrderItem {
  _id: ObjectId;
  orderId: ObjectId;
  productId: ObjectId;
  itemSize: ItemSize;
  itemType: ItemType;
  itemQuantity: number;
  itemName: string;
  itemPriceAtPurchase: number; // price actually paid per item, after discount
  itemOriginalPrice?: number; // missing on old order items
  itemDiscount?: number; // missing on old order items
  createdAt: Date;
  updatedAt: Date;
}

export interface Order {
  _id: ObjectId;
  memberId: ObjectId;
  orderStatus: OrderStatus;
  orderTotal: number;
  orderDelivery: number;
  orderLocation?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderInquiry {
  page: number;
  limit: number;
  orderStatus: OrderStatus;
}

export interface OrderUpdateInput {
  orderId: string;
  orderStatus: OrderStatus;
}

export interface OrderItemInput {
  productId: string;
  itemType: ItemType;
  itemSize: ItemSize;
  itemQuantity: number;
}

export interface AvailableProduct {
  name: string;
  price: number; // discounted price
  originalPrice: number;
  discount: number;
}
