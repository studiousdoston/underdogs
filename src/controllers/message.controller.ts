import { Response } from "express";
import Errors, { HttpCode } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import { SessionRequest } from "../libs/types/member.js";
import { resolvePositiveInt } from "../libs/utils/catalogQuery.js";
import MessageService from "../models/Message.service.js";

const messageService = new MessageService();

//* The member id comes only from the session, never from the request
const messageController: T = {
  //* ------- SPA --------

  //!----- createMessage -----//
  //* Runs after verifyMemberIfLoggedIn: without a login there is no req.member, and it is a guest
  createMessage: async (req: SessionRequest, res: Response) => {
    try {
      console.log("createMessage");
      const result = req.member
        ? await messageService.createMemberMessage(
            String(req.member._id),
            req.body,
          )
        : await messageService.createGuestMessage(req.body);
      res.status(HttpCode.CREATED).json({ data: result });
    } catch (err) {
      console.log("Error, createMessage: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- getMyMessages -----//
  getMyMessages: async (req: SessionRequest, res: Response) => {
    try {
      console.log("getMyMessages");
      const result = await messageService.getMyMessages(
        String(req.member._id),
        resolvePositiveInt(req.query.page, 1),
      );
      res.status(HttpCode.OK).json(result);
    } catch (err) {
      console.log("Error, getMyMessages: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
};

export default messageController;
