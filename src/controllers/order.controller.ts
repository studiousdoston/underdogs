import { Request, Response } from "express";
import { OrderStatus } from "../libs/enums/order.enum.js";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import { SessionRequest } from "../libs/types/member.js";
import { resolvePositiveInt } from "../libs/utils/catalogQuery.js";
import OrderService from "../models/Order.service.js";
import OrderHistoryService from "../models/OrderHistory.service.js";

const orderService = new OrderService();
const orderHistoryService = new OrderHistoryService();
const orderController: T = {
  //! createOrder
  createOrder: async (req: SessionRequest, res: Response) => {
    try {
      const member = req.session?.member;
      if (!member)
        throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);

      const result = await orderService.createOrder(member, req.body);
      res.status(HttpCode.CREATED).json({ data: result });
    } catch (err) {
      console.log("Error, createOrder: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //! createOrderBulk
  createOrderBulk: async (req: SessionRequest, res: Response) => {
    try {
      const member = req.session?.member;
      if (!member)
        throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);

      const { items } = req.body;
      const result = await orderService.createOrderBulk(member, items);
      res.status(HttpCode.CREATED).json({ data: result });
    } catch (err) {
      console.log("Error, createOrderBulk: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- getMyOrders -----//
  getMyOrders: async (req: SessionRequest, res: Response) => {
    try {
      const memberId = req.session?.member?._id;
      if (!memberId)
        throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);

      const { page, limit, orderStatus } = req.query;
      const result = await orderService.getMyOrders(memberId.toString(), {
        page: Number(page) || 1,
        limit: Number(limit) || 5,
        orderStatus: orderStatus as OrderStatus,
      });
      res.status(HttpCode.OK).json(result);
    } catch (err) {
      console.log("Error, getMyOrders: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- getOrderHistory -----//
  //* The page "My orders": ?page and ?status
  getOrderHistory: async (req: SessionRequest, res: Response) => {
    try {
      console.log("getOrderHistory");
      const result = await orderHistoryService.getOrderHistory(
        String(req.member._id),
        resolvePositiveInt(req.query.page, 1),
        req.query.status,
      );
      res.status(HttpCode.OK).json(result);
    } catch (err) {
      console.log("Error, getOrderHistory: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- getOrderById -----//
  getOrderById: async (req: SessionRequest, res: Response) => {
    try {
      const memberId = req.session?.member?._id;
      if (!memberId)
        throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);

      const { id } = req.params;
      const result = await orderService.getOrderById(
        id as string,
        memberId.toString(),
      );
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, getOrderById: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- payOrder -----//
  payOrder: async (req: SessionRequest, res: Response) => {
    try {
      const memberId = req.session?.member?._id;
      if (!memberId)
        throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);

      const { id } = req.params;
      const { addressId, shippingFee } = req.body ?? {};
      //* Both are checked in the service: addressId against this member's own addresses,
      //* shippingFee against the real fee
      const result = await orderService.payOrder(
        id as string,
        memberId.toString(),
        addressId,
        shippingFee,
      );
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, payOrder: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- cancelOrder -----//
  cancelOrder: async (req: SessionRequest, res: Response) => {
    try {
      const memberId = req.session?.member?._id;
      if (!memberId)
        throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);

      const { id } = req.params;
      const result = await orderService.cancelOrder(
        id as string,
        memberId.toString(),
      );
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, cancelOrder: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- deleteOrder -----//
  deleteOrder: async (req: SessionRequest, res: Response) => {
    try {
      const memberId = req.session?.member?._id;
      if (!memberId)
        throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);

      const { id } = req.params;
      await orderService.deleteOrder(id as string, memberId.toString());
      res.status(HttpCode.OK).json({ data: { deleted: true } });
    } catch (err) {
      console.log("Error, deleteOrder: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
};

export default orderController;
