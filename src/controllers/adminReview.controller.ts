import { Request, Response } from "express";
import { FORMER_CUSTOMER } from "../libs/enums/member.enum.js";
import Errors, { HttpCode } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import { ReviewListQuery, ReviewState } from "../libs/types/review.js";
import { toListLinks } from "../libs/utils/adminList.js";
import orderFormat from "../libs/utils/orderFormat.js";
import { MAX_REPLY_TEXT } from "../libs/utils/reviewInput.js";
import {
  buildReviewsUrl,
  hasReviewFilters,
  readReviewListQuery,
  REVIEW_FILTERS,
  reviewedProductUrl,
  REVIEWS_PATH,
} from "../libs/utils/reviewList.js";
import { MAX_SEARCH } from "../libs/utils/searchText.js";
import AdminReviewService from "../models/AdminReview.service.js";
import MemberService from "../models/Member.service.js";

const adminReviewService = new AdminReviewService();
const memberService = new MemberService();

//!----- toLinks -----//
//* Every link keeps the customer, also "Clear filters"
const toLinks = (query: ReviewListQuery) => ({
  ...toListLinks(REVIEWS_PATH, query),
  cleared: buildReviewsUrl({ memberId: query.memberId, page: 1 }),
  all: REVIEWS_PATH,
  product: reviewedProductUrl,
});

//!----- findCustomerName -----//
//* For the title; undefined if the list is about all customers
const findCustomerName = async ({
  memberId,
}: ReviewListQuery): Promise<string | undefined> =>
  memberId &&
  ((await memberService.getCustomerNick(memberId)) ?? FORMER_CUSTOMER);

//!----- toAnswer -----//
//* All that reviews.js draws again after an action
const toAnswer = ({ isHidden, reviewReply }: ReviewState) => ({
  isHidden,
  reply: reviewReply
    ? {
        text: reviewReply.text,
        date: orderFormat.formatDate(reviewReply.repliedAt),
      }
    : null,
});

const adminReviewController: T = {
  //* ------- SSR --------

  //!----- getReviewList -----//
  //* A page past the end redirects to the last page with the same filters
  getReviewList: async (req: Request, res: Response) => {
    try {
      console.log("getReviewList");
      const query = readReviewListQuery(req.query);
      const list = await adminReviewService.getReviews(query);
      const links = toLinks(query);
      if (list.page !== query.page) return res.redirect(links.page(list.page));

      res.set("Cache-Control", "no-store"); //* so the back button never shows an old reply or status
      res.render("reviews", {
        ...list,
        query,
        links,
        customerName: await findCustomerName(query),
        filters: REVIEW_FILTERS,
        isFiltered: hasReviewFilters(query),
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
