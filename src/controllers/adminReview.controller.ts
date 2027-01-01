import { Request, Response } from "express";
import { FORMER_CUSTOMER } from "../libs/enums/member.enum.js";
import Errors, { HttpCode } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import { ReviewState } from "../libs/types/review.js";
import {
  hasCustomerListFilters,
  readCustomerListQuery,
  toCustomerListLinks,
} from "../libs/utils/adminList.js";
import orderFormat from "../libs/utils/orderFormat.js";
import { toShownReply } from "../libs/utils/reply.js";
import { MAX_REPLY_TEXT } from "../libs/utils/reviewInput.js";
import {
  REVIEW_FILTERS,
  reviewedProductUrl,
  REVIEWS_PATH,
} from "../libs/utils/reviewList.js";
import { MAX_SEARCH } from "../libs/utils/searchText.js";
import AdminReviewService from "../models/AdminReview.service.js";
import MemberService from "../models/Member.service.js";

const adminReviewService = new AdminReviewService();
const memberService = new MemberService();

//!----- toAnswer -----//
//* All that reviews.js draws again after an action
const toAnswer = ({ isHidden, reviewReply }: ReviewState) => ({
  isHidden,
  reply: toShownReply(reviewReply),
});

const adminReviewController: T = {
  //* ------- SSR --------

  //!----- getReviewList -----//
  //* A page past the end redirects to the last page with the same filters
  getReviewList: async (req: Request, res: Response) => {
    try {
      console.log("getReviewList");
      const query = readCustomerListQuery(req.query, REVIEW_FILTERS);
      const list = await adminReviewService.getReviews(query);
      const links = toCustomerListLinks(REVIEWS_PATH, query);
      if (list.page !== query.page) return res.redirect(links.page(list.page));

      res.set("Cache-Control", "no-store"); //* so the back button never shows an old reply or status
      res.render("reviews", {
        ...list,
        query,
        links: { ...links, product: reviewedProductUrl },
        customerName: await memberService.getCustomerName(query.memberId),
        filters: REVIEW_FILTERS,
        isFiltered: hasCustomerListFilters(query),
        maxSearch: MAX_SEARCH,
        maxReply: MAX_REPLY_TEXT,
        formerCustomer: FORMER_CUSTOMER,
        format: orderFormat,
      });
    } catch (err) {
      console.log("ERROR: getReviewList", err);
      res.redirect("/admin");
    }
  },

  //* ------- AJAX --------

  //!----- saveReply -----//
  saveReply: async (req: Request, res: Response) => {
    try {
      console.log("saveReply");
      const result = await adminReviewService.saveReply(
        req.params.id,
        req.body?.text,
      );
      res.status(HttpCode.OK).json({ data: toAnswer(result) });
    } catch (err) {
      console.log("ERROR: saveReply", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- deleteReply -----//
  deleteReply: async (req: Request, res: Response) => {
    try {
      console.log("deleteReply");
      const result = await adminReviewService.deleteReply(req.params.id);
      res.status(HttpCode.OK).json({ data: toAnswer(result) });
    } catch (err) {
      console.log("ERROR: deleteReply", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- setHidden -----//
  //* Only isHidden is read from the body; the service checks it
  setHidden: async (req: Request, res: Response) => {
    try {
      console.log("setHidden");
      const result = await adminReviewService.setHidden(
        req.params.id,
        req.body?.isHidden,
      );
      res.status(HttpCode.OK).json({ data: toAnswer(result) });
    } catch (err) {
      console.log("ERROR: setHidden", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
};

export default adminReviewController;
