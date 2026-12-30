import { Response } from "express";
import mongoose from "mongoose";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import { SessionRequest } from "../libs/types/member.js";
import { resolvePositiveInt } from "../libs/utils/catalogQuery.js";
import LikeService from "../models/Like.service.js";

const likeService = new LikeService();

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 8;
const MAX_LIMIT = 50;

//!----- getMemberId -----//
//* The member id comes only from the session (set by verifyMember), never from the request
const getMemberId = (req: SessionRequest): string => String(req.member._id);

//!----- toProductId -----//
//* A product id that isn't a valid ObjectId can't match any product: 404
const toProductId = (value: unknown): string => {
  if (typeof value !== "string" || !mongoose.isObjectIdOrHexString(value))
    throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
  return value;
};

//!----- toListParams -----//
//* page and limit from the query: whole numbers only, limit at most 50
const toListParams = (query: T = {}): { page: number; limit: number } => ({
  page: resolvePositiveInt(query.page, DEFAULT_PAGE),
  limit: Math.min(resolvePositiveInt(query.limit, DEFAULT_LIMIT), MAX_LIMIT),
});

const likeController: T = {
  //* ------- SPA --------

  //!----- likeProduct -----//
  likeProduct: async (req: SessionRequest, res: Response) => {
    try {
      console.log("likeProduct");
      const productId = toProductId(req.params.productId);
      const result = await likeService.likeProduct(getMemberId(req), productId);
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, likeProduct: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- unlikeProduct -----//
  unlikeProduct: async (req: SessionRequest, res: Response) => {
    try {
      console.log("unlikeProduct");
      const productId = toProductId(req.params.productId);
      const result = await likeService.unlikeProduct(
        getMemberId(req),
        productId,
      );
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, unlikeProduct: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- getLikedIds -----//
  getLikedIds: async (req: SessionRequest, res: Response) => {
    try {
      console.log("getLikedIds");
      const result = await likeService.getLikedIds(getMemberId(req));
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, getLikedIds: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- getLikedProducts -----//
  getLikedProducts: async (req: SessionRequest, res: Response) => {
    try {
      console.log("getLikedProducts");
      const { page, limit } = toListParams(req.query);
      const result = await likeService.getLikedProducts(
        getMemberId(req),
        page,
        limit,
      );
      res.status(HttpCode.OK).json(result);
    } catch (err) {
      console.log("Error, getLikedProducts: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
};

export default likeController;
