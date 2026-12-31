import { Response } from "express";
import Errors, { HttpCode } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import { SessionRequest } from "../libs/types/member.js";
import NewsService from "../models/News.service.js";

const newsService = new NewsService();

//* The member id comes only from the session (set by verifyMember), never from the request
const newsController: T = {
  //* ------- SPA --------

  //!----- getNews -----//
  getNews: async (req: SessionRequest, res: Response) => {
    try {
      console.log("getNews");
      const result = await newsService.getNews(String(req.member._id));
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, getNews: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- markSeen -----//
  markSeen: async (req: SessionRequest, res: Response) => {
    try {
      console.log("markSeen");
      const result = await newsService.markSeen(
        String(req.member._id),
        req.body?.page,
      );
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, markSeen: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
};

export default newsController;
