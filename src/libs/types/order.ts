import { ObjectId } from "mongoose";
import { Country } from "../enums/country.enum.js";
import { ItemSize, ItemType, OrderStatus } from "../enums/order.enum.js";
import { ProductColor } from "../enums/product.enum.js";

export interface OrderItem {
  _id: ObjectId;
  orderId: ObjectId;
  productId: ObjectId;
  itemColor?: ProductColor; // missing on old order items
  itemSize: ItemSize;
  itemType: ItemType;
  itemQuantity: number;
  itemName: string;
  itemPriceAtPurchase: number; // price actually paid per item, after discount
  itemOriginalPrice?: number; // missing on old order items
  itemDiscount?: number; // missing on old order items
  itemImage?: string; // first image of the color; missing if it had none
  createdAt: Date;
  updatedAt: Date;
}

export interface Order {
  _id: ObjectId;
  memberId: ObjectId;
  orderStatus: OrderStatus;
  orderTotal: number;
  orderDelivery: number; // shipping fee, saved on payment; 0 until then
  orderLocation?: string;
  orderAddress?: OrderAddress; // copy of the delivery address, saved on payment
  orderPaidAt?: Date; // set once on payment; missing on unpaid and older orders
  orderStatusChangedAt?: Date; // set when the admin delivers or cancels; missing on older orders
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderWithItems extends Order {
  items: OrderItem[];
}

//* Delivery address copied onto the order (no _id, no isDefault)
export interface OrderAddress {
  country?: Country; // missing on older orders, which means KR
  postalCode?: string;
  address: string;
  addressDetail?: string;
  city?: string;
  region?: string;
}

export interface OrderInquiry {
  page: number;
  limit: number;
  orderStatus: OrderStatus;
}

//* Admin orders list: orderStatus is already checked against the allowed values,
//* memberId is a valid id (only this customer's orders)
export interface AdminOrderInquiry {
  page: number;
  limit: number;
  orderStatus?: OrderStatus;
  memberId?: string;
}

//* Admin orders list row: the order, its items and the customer's nick (null if the member is gone)
export interface AdminOrder extends OrderWithItems {
  memberNick: string | null;
}

export type OrderStatusCounts = Record<
  OrderStatus.PAID | OrderStatus.DELIVERED | OrderStatus.CANCELLED,
  number
>;

export interface OrderUpdateInput {
  orderId: string;
  orderStatus: OrderStatus;
}

export interface OrderItemInput {
  productId: string;
  itemType: ItemType;
  itemColor?: ProductColor; // may be left out if the product has one color
  itemSize: ItemSize;
  itemQuantity: number;
}

export interface AvailableProduct {
  name: string;
  color: ProductColor;
  hasOneColor: boolean;
  price: number; // discounted price
  originalPrice: number;
  discount: number;
  image?: string; // first image of the color, as the product stores it
}
