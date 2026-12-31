import { ObjectId } from "mongoose";
import { ProductType } from "../enums/like.enum.js";
import { ItemSize } from "../enums/order.enum.js";
import { ProductColor } from "../enums/product.enum.js";
import { AdminListQuery } from "../utils/adminList.js";

export interface ReviewReply {
  text: string;
  repliedAt: Date;
}

export interface Review {
  _id: ObjectId;
  memberId: ObjectId; // stays when the account is deleted
  productId: ObjectId;
  productType: ProductType;
  reviewRating: number; // 1 to 5
  reviewText?: string;
  reviewPhotos: string[];
  reviewHeight?: number; // cm
  reviewWeight?: number; // kg
  reviewColor?: ProductColor; // missing if the order is from before the colors
  reviewSize: ItemSize;
  isHidden: boolean;
  reviewReply?: ReviewReply;
  createdAt: Date;
  updatedAt: Date;
}

//* The checked JSON of the review form. photos: an existing path, or "new:0" for the first uploaded file
export interface ReviewInput {
  rating: number;
  text?: string;
  height?: number;
  weight?: number;
  photos: string[];
}

export interface NewReviewInput extends ReviewInput {
  orderItemId: string;
}

//* visible reviews per star
export type StarCounts = Record<1 | 2 | 3 | 4 | 5, number>;

export interface ReviewSummary {
  average: number; // one decimal, 0 without reviews
  count: number;
  stars: StarCounts;
}

//* What everybody sees: nothing about the member except the nick
export interface PublicReview extends Pick<
  Review,
  | "_id"
  | "reviewRating"
  | "reviewText"
  | "reviewPhotos"
  | "reviewHeight"
  | "reviewWeight"
  | "reviewColor"
  | "reviewSize"
  | "reviewReply"
  | "createdAt"
> {
  memberNick: string;
}

//* total follows the photo filter, the summary is always about all visible reviews
export interface ProductReviewPage {
  data: PublicReview[];
  total: number;
  summary: ReviewSummary;
}

export interface ReviewedProduct {
  _id: ObjectId;
  productType: ProductType;
  name: string;
  image: string | null; // first photo of the bought color, else of the first color
}

export type OwnReview = Omit<Review, "memberId">;

export interface MyReviews {
  reviews: (OwnReview & { product: ReviewedProduct | null })[]; // null: the product is gone
  toReview: ProductToReview[];
}

export interface ProductToReview {
  orderItemId: ObjectId;
  itemColor?: ProductColor;
  itemSize: ItemSize;
  order: { _id: ObjectId; date: Date }; // date: see getOrderDate
  product: ReviewedProduct;
}

//* The address of the admin list; undefined: not filtered
export interface ReviewListQuery extends AdminListQuery {
  memberId?: string; // only the reviews of this customer
  stars?: string;
  reply?: string;
}

//* One review in the admin list
export interface AdminReview extends Omit<Review, "updatedAt"> {
  productName?: string; // missing if the product is gone
  memberNick?: string; // missing if the account was deleted
}

export interface AdminReviewPage {
  rows: AdminReview[];
  total: number;
  page: number; // the last page if the asked one doesn't exist
  totalPages: number;
}

//* The section on the customer page. total and average: all reviews of the customer, hidden ones too
export interface CustomerReviews {
  data: AdminReview[]; // the newest ones
  total: number;
  average: number;
}

//* All the admin can change
export type ReviewState = Pick<Review, "isHidden" | "reviewReply">;
