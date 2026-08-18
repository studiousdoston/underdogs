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
  itemPriceAtPurchase: number;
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