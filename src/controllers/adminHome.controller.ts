import { Request, Response } from "express";
import { ClothStatus } from "../libs/enums/cloth.enum.js";
import { MemberType } from "../libs/enums/member.enum.js";
import Errors, { HttpCode } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import {
  ChartPoint,
  SalesChart,
  SoldCategory,
  SoldProduct,
  SoldProducts,
  StockRow,
} from "../libs/types/home.js";
import { SessionRequest } from "../libs/types/member.js";
import {
  CHART_TIMES,
  ChartTime,
  readChartTime,
} from "../libs/utils/chartTime.js";
import {
  buildMessagesUrl,
  NEW_MESSAGES_QUERY,
} from "../libs/utils/messageList.js";
import orderFormat from "../libs/utils/orderFormat.js";
import { orNull } from "../libs/utils/orNull.js";
import { formatColorAndSize } from "../libs/utils/productFormat.js";
import { buildListUrl, STOCK_SORT } from "../libs/utils/productList.js";
import {
  findSourceByType,
  formatTypeCategory,
  getProductSource,
  PRODUCT_TYPES,
  productPageUrl,
} from "../libs/utils/productSources.js";
import {
  buildReviewsUrl,
  LOW_UNANSWERED_QUERY,
  UNANSWERED_QUERY,
} from "../libs/utils/reviewList.js";
import { getDay } from "../libs/utils/shopTime.js";
import AdminAttentionService from "../models/AdminAttention.service.js";
import AdminOrderService from "../models/AdminOrder.service.js";
import AdminSalesService from "../models/AdminSales.service.js";
import MemberService from "../models/Member.service.js";

const adminSalesService = new AdminSalesService();
const adminAttentionService = new AdminAttentionService();
const adminOrderService = new AdminOrderService();
const memberService = new MemberService();

const DELETED_PRODUCTS = "Deleted products";

//* ------- THE PAGE --------

//!----- withYesterday -----//
const withYesterday = async <R>(load: (daysLater: number) => Promise<R>) => {
  const [today, yesterday] = await Promise.all([load(0), load(-1)]);
  return { today, yesterday };
};

//!----- loadHome -----//
//* All that is on the page when it opens. The chart and the bars are loaded by home.js
const loadHome = async (now: Date) => {
  const [sales, customers, toDeliver, reviews, stock] = await Promise.all([
    orNull(withYesterday((day) => adminSalesService.getSum(getDay(now, day)))),
    orNull(
      withYesterday((day) => memberService.countNewCustomers(getDay(now, day))),
    ),
    orNull(adminOrderService.getToDeliver()),
    orNull(adminAttentionService.getUnansweredReviews()),
    orNull(adminAttentionService.getLowStock()),
  ]);
  return { now, sales, customers, toDeliver, reviews, stock };
};

//* The product lists behind "and 12 more"
const STOCK_LISTS = PRODUCT_TYPES.map((type) => ({
  name: getProductSource(type).names.list,
  url: buildListUrl(type, {
    status: ClothStatus.ACTIVE, //* the same value in AccessoryStatus
    sort: STOCK_SORT,
    page: 1,
  }),
}));

const LINKS = {
  newMessages: buildMessagesUrl(NEW_MESSAGES_QUERY),
  lowReviews: buildReviewsUrl(LOW_UNANSWERED_QUERY),
  unansweredReviews: buildReviewsUrl(UNANSWERED_QUERY),
  stockLists: STOCK_LISTS,
  product: ({
    productType,
    productId,
  }: Pick<StockRow, "productType" | "productId">): string =>
    productPageUrl(findSourceByType(productType).prefix, productId),
};

//* ------- THE ANSWERS FOR home.js, WITH READY TEXTS --------

//!----- toPointAnswer -----//
const toPointAnswer = ({ unit }: ChartTime, { start, amount }: ChartPoint) => ({
  amount,
  amountText: orderFormat.formatMoney(amount),
  label:
    unit === "day"
      ? orderFormat.formatShortDate(start)
      : orderFormat.formatMonth(start),
  date:
    unit === "day"
      ? orderFormat.formatDate(start)
      : orderFormat.formatMonth(start),
});

//!----- toSalesAnswer -----//
const toSalesAnswer = (
  time: ChartTime,
  { amount, orders, points }: SalesChart,
) => ({
  amountText: orderFormat.formatMoney(amount),
  orders,
  points: points.map((point) => toPointAnswer(time, point)),
});

//!----- toBestBar -----//
//* A deleted product has no page
const toBestBar = (product: SoldProduct) => ({
  name: product.name,
  url: product.isDeleted ? null : LINKS.product(product),
  amount: product.amount,
  amountText: orderFormat.formatMoney(product.amount),
});

//!----- toCategoryBar -----//
const toCategoryBar = ({ category, amount }: SoldCategory) => ({
  name: category
    ? formatTypeCategory(category.type, category.name)
    : DELETED_PRODUCTS,
  url: null,
  amount,
  amountText: orderFormat.formatMoney(amount),
});

//!----- toProductsAnswer -----//
const toProductsAnswer = ({ best, categories }: SoldProducts) => ({
  best: best.map(toBestBar),
  categories: categories.map(toCategoryBar),
});

const adminHomeController: T = {
  //* ------- SSR --------

  //!----- goHome -----//
  //* The number of new messages comes from loadNewMessages. The dashboard is only for the admin; everyone else sees the page as logged out
  goHome: async (req: SessionRequest, res: Response) => {
    try {
      console.log("goHome");
      const member = req.session?.member;
      const isAdmin = member?.memberType === MemberType.ADMIN;

      res.set("Cache-Control", "no-store"); //* so the back button never shows old numbers
      res.render("home", {
        member: isAdmin ? member : undefined,
        home: isAdmin ? await loadHome(new Date()) : null,
        canSignUp: !isAdmin && (await memberService.canSignUpAdmin()),
        times: CHART_TIMES,
        links: LINKS,
        format: { ...orderFormat, formatColorAndSize },
      });
    } catch (err) {
      console.log("ERROR, can't access  goHome ", err);
      res.send("Home Page");
    }
  },

  //* ------- AJAX --------

  //!----- getSales -----//
  getSales: async (req: Request, res: Response) => {
    try {
      console.log("getSales");
      const time = readChartTime(req.query.time);
      const chart = await adminSalesService.getChart(time, new Date());

      res.set("Cache-Control", "no-store");
      res.status(HttpCode.OK).json({ data: toSalesAnswer(time, chart) });
    } catch (err) {
      console.log("ERROR: getSales", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- getSoldProducts -----//
  getSoldProducts: async (req: Request, res: Response) => {
    try {
      console.log("getSoldProducts");
      const time = readChartTime(req.query.time);
      const sold = await adminSalesService.getSoldProducts(time, new Date());

      res.set("Cache-Control", "no-store");
      res.status(HttpCode.OK).json({ data: toProductsAnswer(sold) });
    } catch (err) {
      console.log("ERROR: getSoldProducts", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
};

export default adminHomeController;
