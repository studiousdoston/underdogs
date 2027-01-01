import { NextFunction, Request, Response } from "express";
import { FORMER_CUSTOMER, MemberType } from "../libs/enums/member.enum.js";
import { MessageStatus } from "../libs/enums/message.enum.js";
import Errors, { HttpCode } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import { SessionRequest } from "../libs/types/member.js";
import { MessageState } from "../libs/types/message.js";
import {
  hasCustomerListFilters,
  readCustomerListQuery,
  toCustomerListLinks,
} from "../libs/utils/adminList.js";
import { buildAnswerLink } from "../libs/utils/mailLink.js";
import { MAX_MESSAGE_REPLY } from "../libs/utils/messageInput.js";
import {
  formatTopic,
  MESSAGE_FILTERS,
  MESSAGES_PATH,
} from "../libs/utils/messageList.js";
import orderFormat from "../libs/utils/orderFormat.js";
import { orNull } from "../libs/utils/orNull.js";
import { toShownReply } from "../libs/utils/reply.js";
import { MAX_SEARCH } from "../libs/utils/searchText.js";
import AdminMessageService from "../models/AdminMessage.service.js";
import MemberService from "../models/Member.service.js";

const adminMessageService = new AdminMessageService();
const memberService = new MemberService();

//!----- countNew -----//
//* null if it can't be counted: the page and a saved answer never fail because of it
const countNew = (): Promise<number | null> =>
  orNull(adminMessageService.countNewMessages());

//!----- toAnswer -----//
//* All that messages.js draws again after an action, also the number in the menu
const toAnswer = async ({ messageStatus, messageReply }: MessageState) => ({
  isAnswered: messageStatus === MessageStatus.ANSWERED,
  reply: toShownReply(messageReply),
  newMessages: await countNew(),
});

const adminMessageController: T = {
  //* ------- SSR --------

  //!----- loadNewMessages -----//
  //* For every admin page: the number in the menu (res.locals.newMessages), see showPage in admin-router.ts
  loadNewMessages: async (
    req: SessionRequest,
    res: Response,
    next: NextFunction,
  ) => {
    if (req.session?.member?.memberType === MemberType.ADMIN)
      res.locals.newMessages = await countNew();
    next();
  },

  //!----- getMessageList -----//
  //* A page past the end redirects to the last page with the same filters
  getMessageList: async (req: Request, res: Response) => {
    try {
      console.log("getMessageList");
      const query = readCustomerListQuery(req.query, MESSAGE_FILTERS);
      const list = await adminMessageService.getMessages(query);
      const links = toCustomerListLinks(MESSAGES_PATH, query);
      if (list.page !== query.page) return res.redirect(links.page(list.page));

      res.set("Cache-Control", "no-store"); //* so the back button never shows an old answer or status
      res.render("messages", {
        ...list,
        query,
        links: { ...links, answerByEmail: buildAnswerLink },
        customerName: await memberService.getCustomerName(query.memberId),
        filters: MESSAGE_FILTERS,
        isFiltered: hasCustomerListFilters(query),
        maxSearch: MAX_SEARCH,
        maxReply: MAX_MESSAGE_REPLY,
        formerCustomer: FORMER_CUSTOMER,
        format: { ...orderFormat, formatTopic },
      });
    } catch (err) {
      console.log("ERROR: getMessageList", err);
      res.redirect("/admin");
    }
  },

  //* ------- AJAX --------

  //!----- saveReply -----//
  saveReply: async (req: Request, res: Response) => {
    try {
      console.log("saveReply");
      const result = await adminMessageService.saveReply(
        req.params.id,
        req.body?.text,
      );
      res.status(HttpCode.OK).json({ data: await toAnswer(result) });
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
      const result = await adminMessageService.deleteReply(req.params.id);
      res.status(HttpCode.OK).json({ data: await toAnswer(result) });
    } catch (err) {
      console.log("ERROR: deleteReply", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- setAnswered -----//
  //* Only isAnswered is read from the body; the service checks it
  setAnswered: async (req: Request, res: Response) => {
    try {
      console.log("setAnswered");
      const result = await adminMessageService.setAnswered(
        req.params.id,
        req.body?.isAnswered,
      );
      res.status(HttpCode.OK).json({ data: await toAnswer(result) });
    } catch (err) {
      console.log("ERROR: setAnswered", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- deleteMessage -----//
  deleteMessage: async (req: Request, res: Response) => {
    try {
      console.log("deleteMessage");
      await adminMessageService.deleteMessage(req.params.id);
      res
        .status(HttpCode.OK)
        .json({ data: { deleted: true, newMessages: await countNew() } });
    } catch (err) {
      console.log("ERROR: deleteMessage", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
};

export default adminMessageController;
