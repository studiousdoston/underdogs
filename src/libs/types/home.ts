import { ObjectId } from "mongoose";
import { ProductType } from "../enums/like.enum.js";
import { ProductColor } from "../enums/product.enum.js";

//* The numbers of the admin home. amount is always in $

export interface SalesSum {
  amount: number; // with shipping
  orders: number;
}

//* start: of the day or month
export interface ChartPoint extends SalesSum {
  start: Date;
}

export interface SalesChart extends SalesSum {
  points: ChartPoint[]; // every day or month, also without sales
}

//* isDeleted: the name comes from the newest order
export interface SoldProduct {
  productId: ObjectId;
  productType: ProductType;
  name: string;
  isDeleted: boolean;
  amount: number; // without shipping, also below
}

//* null: products that are gone, their category is not known
export interface SoldCategory {
  category: { type: ProductType; name: string } | null;
  amount: number;
}

export interface SoldProducts {
  best: SoldProduct[];
  categories: SoldCategory[];
}

export interface ToDeliver {
  count: number;
  oldest: Date | null;
}

export interface UnansweredReviews {
  low: number; // 1 or 2 stars
  others: number;
}

//* One color and size of a product
export interface StockRow {
  productId: ObjectId;
  productType: ProductType;
  name: string;
  color: ProductColor;
  size: string;
  stock: number;
}

export interface StockGroup {
  rows: StockRow[]; // the first ones
  more: number; // how many aren't in rows
}

export interface LowStock {
  almostGone: StockGroup;
  soldOut: StockGroup;
}
