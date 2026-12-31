import { Request, Response } from "express";
import Errors, { HttpCode } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import { SessionRequest } from "../libs/types/member.js";
import { resolvePositiveInt } from "../libs/utils/catalogQuery.js";
import { dropEndedSession } from "../libs/utils/memberSession.js";
import MyReviewsService from "../models/MyReviews.service.js";
import ReviewService from "../models/Review.service.js";

const reviewService = new ReviewService();
const myReviewsService = new MyReviewsService();

//!----- getMemberId -----//
//* The member id comes only from the session (set by verifyMember), never from the request
const getMemberId = (req: SessionRequest): string => String(req.member._id);

//!----- getFiles -----//
//* Runs after uploadReviewPhotos
const getFiles = (req: SessionRequest): Buffer[] =>
  ((req.files ?? []) as Express.Multer.File[]).map((file) => file.buffer);

const reviewController: T = {
  //* ------- SPA --------

  //!----- getProductReviews -----//
  getProductReviews: async (req: Request, res: Response) => {
    try {
      console.log("getProductReviews");
      const result = await reviewService.getProductReviews(
        req.params.id,
        resolvePositiveInt(req.query.page, 1),
        req.query.photos === "true",
      );
      res.status(HttpCode.OK).json(result);
    } catch (err) {
      console.log("Error, getProductReviews: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- getMyReviews -----//
  getMyReviews: async (req: SessionRequest, res: Response) => {
    try {
      console.log("getMyReviews");
      const result = await myReviewsService.getMyReviews(getMemberId(req));
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, getMyReviews: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- createReview -----//
  createReview: async (req: SessionRequest, res: Response) => {
    try {
      console.log("createReview");
      const result = await reviewService.createReview(
        getMemberId(req),
        req.body?.review,
        getFiles(req),
      );
      await dropEndedSession(req);
      res.status(HttpCode.CREATED).json({ data: result });
    } catch (err) {
      console.log("Error, createReview: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- updateReview -----//
  updateReview: async (req: SessionRequest, res: Response) => {
    try {
      console.log("updateReview");
      const result = await reviewService.updateReview(
        getMemberId(req),
        req.params.id,
        req.body?.review,
        getFiles(req),
      );
      await dropEndedSession(req);
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, updateReview: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- deleteReview -----//
  deleteReview: async (req: SessionRequest, res: Response) => {
    try {
      console.log("deleteReview");
      await reviewService.deleteReview(getMemberId(req), req.params.id);
      await dropEndedSession(req);
      res.status(HttpCode.OK).json({ data: { deleted: true } });
    } catch (err) {
      console.log("Error, deleteReview: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
};

export default reviewController;
