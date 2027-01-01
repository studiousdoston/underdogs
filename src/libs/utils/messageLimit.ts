import { Request, Response } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import Errors, { HttpCode, Message } from "../Errors.js";
import { SessionRequest } from "../types/member.js";

const ONE_HOUR = 60 * 60 * 1000;
const MAX_MESSAGES = 5;

//!----- toSender -----//
//* Runs after verifyMemberIfLoggedIn: the member, or the address of a guest.
//* ipKeyGenerator: one connection has very many IPv6 addresses, they count as one
const toSender = (req: Request): string => {
  const { member } = req as SessionRequest;
  return member
    ? `member-${member._id}`
    : `guest-${ipKeyGenerator(req.ip ?? "")}`;
};

//!----- limitMessages -----//
//* Only messages that were really sent count. The counter is in memory, so a restart sets it to 0.
//* Behind Nginx req.ip is the address of the guest because of TRUSTED_PROXY in config.ts
export const limitMessages = rateLimit({
  windowMs: ONE_HOUR,
  limit: MAX_MESSAGES,
  skipFailedRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: toSender,
  handler: (_req: Request, res: Response) => {
    const err = new Errors(
      HttpCode.TOO_MANY_REQUESTS,
      Message.TOO_MANY_MESSAGES,
    );
    res.status(err.code).json(err);
  },
});
