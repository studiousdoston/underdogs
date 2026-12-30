import { Response } from "express";
import { OrderStatus } from "../libs/enums/order.enum.js";
import Errors, { HttpCode } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import { SessionRequest } from "../libs/types/member.js";
import { AdminOrderInquiry } from "../libs/types/order.js";
import AdminOrderService from "../models/AdminOrder.service.js";

const adminOrderService = new AdminOrderService();

const DEFAULT_LIMIT = 10;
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
//* Only a known status gets through, as the enum value itself, never the raw query value
const toAdminOrderInquiry = (query: T): AdminOrderInquiry => ({
  page: toPositiveInt(query.page, 1),
  limit: Math.min(toPositiveInt(query.limit, DEFAULT_LIMIT), MAX_LIMIT),
  orderStatus: LIST_STATUSES.find((s) => s === query.orderStatus),
});

const adminOrderController: T = {
  //!----- getAllOrders -----//
  //* JSON for now; the admin orders page will render here
  getAllOrders: async (req: SessionRequest, res: Response) => {
    try {
      console.log("getAllOrders");
      const inquiry = toAdminOrderInquiry(req.query);
      const result = await adminOrderService.getAllOrders(inquiry);
      res.status(HttpCode.OK).json(result);
    } catch (err) {
      console.log("Error, getAllOrders: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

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
