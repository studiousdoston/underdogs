import { Country, DEFAULT_COUNTRY } from "../enums/country.enum.js";
import { OrderStatus } from "../enums/order.enum.js";
import { Order, OrderAddress, OrderItem } from "../types/order.js";
import { Product } from "../types/product.js";
import { orderGrandTotal } from "./orderAmount.js";
import { getOrderDate } from "./orderDate.js";
import { DEFAULT_PAGE_SIZE } from "./pagination.js";
import { getDiscountedPrice } from "./price.js";
import { formatColor, formatSize, formatVariant } from "./productFormat.js";
import { SHOP_TIME_ZONE } from "./shopTime.js";

//* Display helpers for the admin orders page and customer page; passed to EJS as `format`

const ORDER_DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: SHOP_TIME_ZONE,
});

const SHORT_DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: SHOP_TIME_ZONE,
});

const MONTH = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  year: "numeric",
  timeZone: SHOP_TIME_ZONE,
});

const COUNTRY_NAMES = new Intl.DisplayNames(["en"], { type: "region" });

const STATUS_NAMES: Record<OrderStatus, string> = {
  [OrderStatus.IN_CART]: "In cart",
  [OrderStatus.PAID]: "Preparing",
  [OrderStatus.DELIVERED]: "Delivered",
  [OrderStatus.CANCELLED]: "Cancelled",
};

//* Classes of public/css/style.css
const STATUS_COLORS: Record<OrderStatus, string> = {
  [OrderStatus.IN_CART]: "tone-neutral",
  [OrderStatus.PAID]: "tone-info",
  [OrderStatus.DELIVERED]: "tone-success",
  [OrderStatus.CANCELLED]: "tone-neutral",
};

//!----- formatDate -----//
//* Like "30 Dec 2026" (Seoul time)
const formatDate = (date: Date): string => ORDER_DATE.format(new Date(date));

//!----- formatShortDate -----//
//* Like "30 Dec"
const formatShortDate = (date: Date): string => SHORT_DATE.format(date);

//!----- formatMonth -----//
//* Like "Dec 2026"
const formatMonth = (date: Date): string => MONTH.format(date);

//!----- formatOrderDate -----//
//* Payment date, or the creation date for older orders
const formatOrderDate = (order: Order): string =>
  formatDate(getOrderDate(order));

//!----- formatOrderNumber -----//
//* "#" + last 6 characters of the id, in capitals
const formatOrderNumber = (id: Order["_id"]): string =>
  `#${id.toString().slice(-6).toUpperCase()}`;

//!----- formatMoney -----//
const formatMoney = (amount: number): string => `$${amount.toFixed(2)}`;

//!----- formatShipping -----//
const formatShipping = (amount: number): string =>
  amount === 0 ? "Free" : formatMoney(amount);

//!----- statusName -----//
const statusName = (status: OrderStatus): string => STATUS_NAMES[status];

//!----- statusColor -----//
//* Color class for the status label
const statusColor = (status: OrderStatus): string => STATUS_COLORS[status];

//!----- countItems -----//
//* Number of pieces in the order, not the number of rows
const countItems = (items: OrderItem[]): number =>
  items.reduce((sum, item) => sum + item.itemQuantity, 0);

//!----- countryName -----//
//* "JP" -> "Japan"; older orders have no country and went to Korea
const countryName = (country: Country = DEFAULT_COUNTRY): string =>
  COUNTRY_NAMES.of(country) ?? country;

//!----- addressLines -----//
//* The delivery address line by line, without empty parts
const addressLines = (address: OrderAddress): string[] =>
  [
    address.postalCode,
    address.address,
    address.addressDetail,
    [address.city, address.region].filter(Boolean).join(", "),
    countryName(address.country),
  ].filter((line): line is string => Boolean(line));

//!----- imageUrl -----//
//* Stored paths look like "uploads/clothes/x.jpg"; the browser needs a leading "/"
const imageUrl = (path: string): string =>
  /^(https?:)?\//.test(path) ? path : `/${path}`;

//!----- productName -----//
const productName = (product: Product): string =>
  "clothName" in product ? product.clothName : product.accessoryName;

//!----- productPrice -----//
//* What customers pay now, with the discount
const productPrice = (product: Product): number =>
  "clothName" in product
    ? getDiscountedPrice(product.clothPrice, product.clothDiscount)
    : getDiscountedPrice(product.accessoryPrice, product.accessoryDiscount);

//!----- ordersPageUrl -----//
//* Link to one page of the list; keeps the status and customer filters, and a limit other than the default 10
const ordersPageUrl = (
  status: OrderStatus | undefined,
  page: number,
  limit = DEFAULT_PAGE_SIZE,
  memberId?: string,
): string => {
  const params = new URLSearchParams();
  if (memberId) params.set("memberId", memberId);
  if (status) params.set("orderStatus", status);
  if (page > 1) params.set("page", String(page));
  if (limit !== DEFAULT_PAGE_SIZE) params.set("limit", String(limit));
  const query = params.toString();
  return query ? `/admin/order/all?${query}` : "/admin/order/all";
};

//!----- customerOrdersUrl -----//
//* All orders of one customer; with an orderId, the page with this order, and orders.js selects it
const customerOrdersUrl = (
  memberId: Order["memberId"],
  orderId?: Order["_id"],
): string => {
  const url = ordersPageUrl(undefined, 1, undefined, memberId.toString());
  return orderId ? `${url}&orderId=${orderId}` : url;
};

const orderFormat = {
  formatDate,
  formatShortDate,
  formatMonth,
  formatOrderDate,
  formatOrderNumber,
  formatMoney,
  formatShipping,
  formatColor,
  formatSize,
  formatVariant,
  statusName,
  statusColor,
  countItems,
  orderGrandTotal,
  addressLines,
  imageUrl,
  productName,
  productPrice,
  ordersPageUrl,
  customerOrdersUrl,
};

export default orderFormat;
