import { Country, DEFAULT_COUNTRY } from "../enums/country.enum.js";
import { ItemSize, OrderStatus } from "../enums/order.enum.js";
import { Order, OrderAddress, OrderItem } from "../types/order.js";

//* Display helpers for the admin orders page; passed to EJS as `format`

export const DEFAULT_PAGE_SIZE = 10;

const ORDER_DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Seoul",
});

const COUNTRY_NAMES = new Intl.DisplayNames(["en"], { type: "region" });

const STATUS_NAMES: Record<OrderStatus, string> = {
  [OrderStatus.IN_CART]: "In cart",
  [OrderStatus.PAID]: "Preparing",
  [OrderStatus.DELIVERED]: "Delivered",
  [OrderStatus.CANCELLED]: "Cancelled",
};

const STATUS_COLORS: Record<OrderStatus, string> = {
  [OrderStatus.IN_CART]: "bg-white/10 text-[var(--text-muted)] border-white/10",
  [OrderStatus.PAID]: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  [OrderStatus.DELIVERED]: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  [OrderStatus.CANCELLED]: "bg-white/10 text-gray-400 border-white/15",
};

//!----- formatOrderDate -----//
//* Payment date, or the creation date for older orders, like "30 Dec 2026" (Seoul time)
const formatOrderDate = (order: Order): string =>
  ORDER_DATE.format(new Date(order.orderPaidAt ?? order.createdAt));

//!----- formatOrderNumber -----//
//* "#" + last 6 characters of the id, in capitals
const formatOrderNumber = (id: Order["_id"]): string =>
  `#${id.toString().slice(-6).toUpperCase()}`;

//!----- formatMoney -----//
const formatMoney = (amount: number): string => `$${amount.toFixed(2)}`;

//!----- formatShipping -----//
const formatShipping = (amount: number): string =>
  amount === 0 ? "Free" : formatMoney(amount);

//!----- formatSize -----//
const formatSize = (size: ItemSize): string =>
  size === ItemSize.ONE_SIZE ? "One size" : size;

//!----- statusName -----//
const statusName = (status: OrderStatus): string => STATUS_NAMES[status];

//!----- statusColor -----//
//* Tailwind classes for the status label
const statusColor = (status: OrderStatus): string => STATUS_COLORS[status];

//!----- countItems -----//
//* Number of pieces in the order, not the number of rows
const countItems = (items: OrderItem[]): number =>
  items.reduce((sum, item) => sum + item.itemQuantity, 0);

//!----- orderGrandTotal -----//
//* What the customer paid: products + shipping
const orderGrandTotal = (order: Order): number =>
  order.orderTotal + order.orderDelivery;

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

//!----- ordersPageUrl -----//
//* Link to one page of the list; keeps the status filter, and a limit other than the default 10
const ordersPageUrl = (
  status: OrderStatus | undefined,
  page: number,
  limit = DEFAULT_PAGE_SIZE,
): string => {
  const params = new URLSearchParams();
  if (status) params.set("orderStatus", status);
  if (page > 1) params.set("page", String(page));
  if (limit !== DEFAULT_PAGE_SIZE) params.set("limit", String(limit));
  const query = params.toString();
  return query ? `/admin/order/all?${query}` : "/admin/order/all";
};

const orderFormat = {
  formatOrderDate,
  formatOrderNumber,
  formatMoney,
  formatShipping,
  formatSize,
  statusName,
  statusColor,
  countItems,
  orderGrandTotal,
  addressLines,
  imageUrl,
  ordersPageUrl,
};

export default orderFormat;
