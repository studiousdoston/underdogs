import { Response } from "express";
import { OrderStatus } from "../libs/enums/order.enum.js";
import Errors, { HttpCode } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import { SessionRequest } from "../libs/types/member.js";
import { AdminOrderInquiry } from "../libs/types/order.js";
import { isObjectIdText } from "../libs/utils/objectId.js";
import orderFormat, { DEFAULT_PAGE_SIZE } from "../libs/utils/orderFormat.js";
import AdminOrderService from "../models/AdminOrder.service.js";

const adminOrderService = new AdminOrderService();

const MAX_LIMIT = 50;

//* Statuses the admin list can filter by
const LIST_STATUSES = [
  OrderStatus.PAID,
  OrderStatus.DELIVERED,
  OrderStatus.CANCELLED,
];

//!----- toPositiveInt -----//
//* Query value -> whole number above 0, else the fallback
const toPositiveInt = (value: unknown, fallback: number): number => {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 ? num : fallback;
};

//!----- toAdminOrderInquiry -----//
//* Only a known status gets through, as the enum value itself, never the raw query value.
//* An invalid memberId is ignored
const toAdminOrderInquiry = (query: T): AdminOrderInquiry => ({
  page: toPositiveInt(query.page, 1),
  limit: Math.min(toPositiveInt(query.limit, DEFAULT_PAGE_SIZE), MAX_LIMIT),
  orderStatus: LIST_STATUSES.find((s) => s === query.orderStatus),
  memberId: isObjectIdText(query.memberId) ? query.memberId : undefined,
});

//!----- countPages -----//
//* At least 1, so an empty filter still shows "Page 1 of 1"
const countPages = (total: number, limit: number): number =>
  Math.max(1, Math.ceil(total / limit));

const adminOrderController: T = {
  //* ------- SSR --------

  //!----- getAllOrders -----//
  //* Renders the orders page; a page past the end redirects to the last page of the same filter
  getAllOrders: async (req: SessionRequest, res: Response) => {
    try {
      console.log("getAllOrders");
      const inquiry = toAdminOrderInquiry(req.query);
      const { data, total, counts } =
        await adminOrderService.getAllOrders(inquiry);
      const totalPages = countPages(total, inquiry.limit);

      if (inquiry.page > totalPages) {
        const { orderStatus, limit, memberId } = inquiry;
        return res.redirect(
          orderFormat.ordersPageUrl(orderStatus, totalPages, limit, memberId),
        );
      }

      const customerNick =
        inquiry.memberId &&
        (await adminOrderService.getCustomerNick(inquiry.memberId));

      res.render("orders", {
        orders: data,
        counts,
        total,
        page: inquiry.page,
        limit: inquiry.limit,
        totalPages,
        orderStatus: inquiry.orderStatus,
        memberId: inquiry.memberId,
        customerNick,
        format: orderFormat,
      });
    } catch (err) {
      console.log("Error, getAllOrders: ", err);
      res.redirect("/admin/login");
    }
  },

  //* ------- AJAX --------

  //!----- updateChosenOrder -----//
  //* Only orderStatus is read from the body; the service checks it
  updateChosenOrder: async (req: SessionRequest, res: Response) => {
    try {
      console.log("updateChosenOrder");
      const { id } = req.params;
      const { orderStatus } = req.body ?? {};
      const result = await adminOrderService.updateOrderStatus(
        id as string,
        orderStatus,
      );
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, updateChosenOrder: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
};

export default adminOrderController;
