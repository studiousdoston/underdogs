import { NextFunction, Request, Response } from "express";
import { T } from "../libs/types/common.js";
import {
  SessionRequest,
  ExtendedRequest,
  LoginInput,
  Member,
  MemberInput,
} from "../libs/types/member.js";
import { MemberStatus, MemberType } from "../libs/enums/member.enum.js";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { ADMIN_COOKIE, SESSION_COOKIE_OPTIONS } from "../libs/config.js";
import {
  buildUrl,
  buildUrlWithBack,
  hasFilters,
  ListFilter,
  parseBack,
  readStatusListQuery,
  toListLinks,
} from "../libs/utils/adminList.js";
import orderFormat from "../libs/utils/orderFormat.js";
import { DEFAULT_PAGE_SIZE } from "../libs/utils/pagination.js";
import {
  buildReviewsUrl,
  customerReviewsUrl,
  reviewedProductUrl,
  REVIEWS_PATH,
  UNANSWERED_QUERY,
} from "../libs/utils/reviewList.js";
import { MAX_SEARCH } from "../libs/utils/searchText.js";
import AddressService from "../models/Address.service.js";
import AdminOrderService from "../models/AdminOrder.service.js";
import AdminReviewService from "../models/AdminReview.service.js";
import LikeService from "../models/Like.service.js";
import MemberService from "../models/Member.service.js";

const memberService = new MemberService();
const adminOrderService = new AdminOrderService();
const adminReviewService = new AdminReviewService();
const addressService = new AddressService();
const likeService = new LikeService();

const NEWEST_LIKES = 10;
const USERS_PATH = "/admin/user/all";
const USER_STATUS_FILTER: ListFilter = {
  name: "status",
  label: "Status",
  choices: [
    { value: MemberStatus.ACTIVE, name: "Active" },
    { value: MemberStatus.BLOCK, name: "Blocked" },
  ],
};

//!----- loadCustomerSections -----//
//* Everything below the profile; a new section on the customer page starts here
const loadCustomerSections = async (memberId: string) => {
  //* The first page of the filtered orders page, so the #order-<id> links always find their order
  const firstPage = { page: 1, limit: DEFAULT_PAGE_SIZE, memberId };
  const [orders, totalSpent, reviews, addresses, likes] = await Promise.all([
    adminOrderService.getAllOrders(firstPage),
    adminOrderService.getTotalSpent(memberId),
    adminReviewService.getCustomerReviews(memberId),
    addressService.getAddresses(memberId),
    likeService.getLikedProducts(memberId, 1, NEWEST_LIKES),
  ]);
  return { orders, totalSpent, reviews, addresses, likes };
};

//!----- countUnanswered -----//
//* 0 without an admin login, and if counting fails: the home page opens anyway
const countUnanswered = async (member?: Member): Promise<number> => {
  if (member?.memberType !== MemberType.ADMIN) return 0;
  try {
    return await adminReviewService.countUnanswered();
  } catch (err) {
    console.log("ERROR: countUnanswered", err);
    return 0;
  }
};

const adminController: T = {
  //!----- goHome -----//
  goHome: async (req: SessionRequest, res: Response) => {
    try {
      console.log("goHome");
      const member = req.session?.member;
      const unanswered = await countUnanswered(member);

      res.set("Cache-Control", "no-store"); //* so the back button never shows an old number
      res.render("home", {
        member,
        unanswered,
        reviewsUrl: unanswered
          ? buildReviewsUrl(UNANSWERED_QUERY)
          : REVIEWS_PATH,
      });
    } catch (err) {
      console.log("ERROR, can't access  goHome ", err);
      res.send("Home Page");
    }
  },
  //!----- getSignup -----//
  getSignup: (req: Request, res: Response) => {
    try {
      res.render("signup");
    } catch (err) {
      console.log("ERROR, can't access the signup page");
      res.redirect("/admin");
    }
  },
  //!----- getLogin -----//
  getLogin: (req: Request, res: Response) => {
    try {
      res.render("login");
    } catch (err) {
      console.log("ERROR, can't access login page", err);
      res.redirect("/admin");
    }
  },
  //!----- processSignup -----//
  processSignup: async (req: SessionRequest, res: Response) => {
    try {
      console.log("processSignup");
      const newMember: MemberInput = req.body;
      newMember.memberType = MemberType.ADMIN; //? <-
      const result = await memberService.processSignup(newMember);

      req.session.member = result;
      req.session.save(() => {
        res.redirect("/admin");
      });
    } catch (err) {
      console.log("ERROR, can't access the signup page", err);
      const message =
        err instanceof Errors ? err.message : Message.SOMETHING_WENT_WRONG;
      res.send(
        `<script>
          alert("${message}");
          window.location.replace('/admin/signup')
         </script>`,
      );
    }
  },
  //!----- processLogin -----//
  processLogin: async (req: SessionRequest, res: Response) => {
    try {
      console.log("processLogin");

      const input: LoginInput = req.body;
      const result = await memberService.processLogin(input);
      //TODO SESSIONS AUTHENTICATION
      req.session.member = result;
      req.session.save(() => {
        res.redirect("/admin");
      });
      // res.json(result);
    } catch (err) {
      console.log("ERROR, can't access the processLogin", err);
      const message =
        err instanceof Errors ? err.message : Message.SOMETHING_WENT_WRONG;
      res.send(
        `<script>
          alert("${message}");
          window.location.replace('/admin/login')
         </script>`,
      );
    }
  },
  //!----- logout -----//
  logout: async (req: SessionRequest, res: Response) => {
    try {
      console.log("logout");
      req.session.destroy((err) => {
        if (err) console.log("Error destroying session:", err);
        res.clearCookie(ADMIN_COOKIE, SESSION_COOKIE_OPTIONS);
        res.redirect("/admin");
      });
    } catch (err) {
      console.log("ERROR, can't access logout", err);
      res.redirect("/admin");
    }
  },
  //!----- getUsers -----//
  //* A page past the end redirects to the last page with the same filters
  getUsers: async (req: Request, res: Response) => {
    try {
      console.log("getUsers");
      const query = readStatusListQuery(req.query, USER_STATUS_FILTER);
      const list = await memberService.getUsers(query);
      const links = toListLinks(USERS_PATH, query);
      if (list.page !== query.page) return res.redirect(links.page(list.page));

      res.set("Cache-Control", "no-store"); //* so the back button never shows an old status
      res.render("users", {
        ...list,
        query,
        links: {
          ...links,
          customer: (id: unknown) =>
            buildUrlWithBack(`/admin/user/${id}`, query),
        },
        filters: [USER_STATUS_FILTER],
        isFiltered: hasFilters(query),
        maxSearch: MAX_SEARCH,
        format: orderFormat,
      });
    } catch (err) {
      console.log("Error, getUsers: ", err);
      res.redirect("/admin");
    }
  },

  //!----- getCustomerPage -----//
  //* ?back is the list the admin came from. An invalid or unknown id, or an admin account, goes to the list
  getCustomerPage: async (req: Request, res: Response) => {
    try {
      console.log("getCustomerPage");
      const customer = await memberService.getCustomer(req.params.id);
      const sections = await loadCustomerSections(customer._id.toString());

      const back = readStatusListQuery(
        parseBack(req.query.back),
        USER_STATUS_FILTER,
      );
      res.render("customer", {
        customer,
        ...sections,
        reviewLinks: {
          customer: customerReviewsUrl,
          product: reviewedProductUrl,
        },
        listUrl: buildUrl(USERS_PATH, back),
        format: orderFormat,
      });
    } catch (err) {
      console.log("Error, getCustomerPage: ", err);
      res.redirect(USERS_PATH);
    }
  },

  //!----- updateChosenUser -----//
  //* Only _id and memberStatus are read from the body; the service checks them
  updateChosenUser: async (req: Request, res: Response) => {
    try {
      console.log("updateChosenUser");
      const { _id, memberStatus } = req.body ?? {};
      const result = await memberService.updateMemberStatus(_id, memberStatus);

      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, updateChosenUser: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
  //!----- checkAuthSession -----//
  checkAuthSession: async (req: SessionRequest, res: Response) => {
    try {
      console.log("checkAuthSession");
      if (req.session?.member) {
        res.send(`<script>alert("${req.session.member.memberNick}")</script>`);
      } else {
        res.send(`<script>alert("${Message.NOT_AUTHENTICATED}")</script>`);
      }
    } catch (err) {
      console.log("ERROR, can't access the processLogin", err);
      res.send(err);
    }
  },

  //! ----- verifAdmin -----//
  verifyAdmin: (req: SessionRequest, res: Response, next: NextFunction) => {
    if (req.session?.member?.memberType === MemberType.ADMIN) {
      req.member = req.session.member;
      next();
    } else {
      const message = Message.NOT_AUTHENTICATED;
      res.send(
        `<script>alert("${message}"); window.location.replace('/admin/login');</script>`,
      );
    }
  },
};

export default adminController;
