import { NextFunction, Request, Response } from "express";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import {
  SessionRequest,
  ExtendedRequest,
  LoginInput,
  Member,
  MemberInput,
  PasswordInput,
} from "../libs/types/member.js";
import { MEMBER_COOKIE, SESSION_COOKIE_OPTIONS } from "../libs/config.js";
import { endSession, savePasswordDate } from "../libs/utils/memberSession.js";
import AccountService from "../models/Account.service.js";
import MemberService from "../models/Member.service.js";
import { MemberType } from "../libs/enums/member.enum.js";
//* MemberType enum, used to force USER on storefront signup

const memberService = new MemberService();
const accountService = new AccountService();

//!----- toPasswordInput -----//
const toPasswordInput = (body: T = {}): PasswordInput => ({
  currentPassword: body.currentPassword,
  newPassword: body.newPassword,
});

//!----- endDeletedLogin -----//
//* The account is already gone, so an error here is only logged; verifyMember refuses this session anyway
const endDeletedLogin = async (
  req: SessionRequest,
  res: Response,
): Promise<void> => {
  try {
    await endSession(req, res);
  } catch (err) {
    console.log("ERROR, endDeletedLogin:", err);
  }
};

//!----- refuseLogin -----//
//* Used by verifyMember: ends the session on a 401, but never on a database error
const refuseLogin = async (
  err: unknown,
  req: SessionRequest,
  res: Response,
): Promise<void> => {
  try {
    if (!(err instanceof Errors)) throw err;
    if (req.session?.member) await endSession(req, res);
    res.status(err.code).json(err);
  } catch (error) {
    console.log("ERROR, verifyMember:", error);
    res.status(Errors.standard.code).json(Errors.standard);
  }
};

const memberController: T = {
  //!----- signup -----//
  signup: async (req: SessionRequest, res: Response) => {
    try {
      console.log("signup");
      const { memberNick, memberEmail, memberPassword } = req.body;
      //* Pick only the allowed signup fields; ignore everything else in body

      const input: MemberInput = {
        memberNick,
        memberEmail,
        memberPassword,
        memberType: MemberType.USER,
      };
      //* Build input ourselves and force USER, so clients can't sign up as ADMIN

      const result: Member = await memberService.signup(input);

      //* session store
      req.session.member = result;
      req.session.passwordChangedAt = undefined; //* this session may have had another member before
      req.session.save(() => {
        res.status(HttpCode.CREATED).json({ member: result });
      });
    } catch (err) {
      console.log("ERROR, can't access the signup", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //! ----- login -----//
  login: async (req: SessionRequest, res: Response) => {
    try {
      console.log("login");
      const input: LoginInput = req.body;
      const { member, passwordChangedAt } = await memberService.login(input);

      //* session store
      req.session.member = member;
      req.session.passwordChangedAt = passwordChangedAt;
      req.session.save(() => {
        res.status(HttpCode.CREATED).json({ member });
      });
    } catch (err) {
      console.log("ERROR: can't access the login", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- logout -----//
  logout: (req: SessionRequest, res: Response) => {
    try {
      console.log("logout");
      req.session.destroy((err) => {
        if (err) {
          console.log("Error destroying session:", err);
          return res.status(Errors.standard.code).json(Errors.standard);
        }
        res.clearCookie(MEMBER_COOKIE, SESSION_COOKIE_OPTIONS);
        res.status(HttpCode.OK).json({ logout: true });
      });
    } catch (err) {
      console.log("Error logout: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- changePassword -----//
  //* The member id comes only from the session; the answer never contains the password or its hash
  changePassword: async (req: SessionRequest, res: Response) => {
    try {
      console.log("changePassword");
      const input = toPasswordInput(req.body);
      const changedAt = await memberService.changePassword(
        String(req.member._id),
        input,
      );
      await savePasswordDate(req, changedAt);
      res.status(HttpCode.OK).json({ data: { changed: true } });
    } catch (err) {
      console.log("Error, changePassword: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- deleteAccount -----//
  //* The member id comes only from the session
  deleteAccount: async (req: SessionRequest, res: Response) => {
    try {
      console.log("deleteAccount");
      await accountService.deleteAccount(
        String(req.member._id),
        req.body?.password,
      );
      await endDeletedLogin(req, res);
      res.status(HttpCode.OK).json({ data: { deleted: true } });
    } catch (err) {
      console.log("Error, deleteAccount: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- getMe -----//
  getMe: (req: SessionRequest, res: Response) => {
    res.status(HttpCode.OK).json({ member: req.member });
  },

  //! ----- verifyMember -----//
  //* Checks the member in the database on every request; req.member is always fresh.
  //* Only a 401 ends the session: a database error is a 500 and logs nobody out
  verifyMember: async (
    req: SessionRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      if (!req.session?.member)
        throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);

      req.member = await memberService.verifyLogin(
        String(req.session.member._id),
        req.session.passwordChangedAt,
      );
    } catch (err) {
      return refuseLogin(err, req, res);
    }
    next();
  },

  //!----- verifyMemberIfLoggedIn -----//
  //* For routes that guests can use too: they have no req.member. A login that has ended is still a 401,
  //* so a customer never becomes a guest without knowing it
  verifyMemberIfLoggedIn: (
    req: SessionRequest,
    res: Response,
    next: NextFunction,
  ) => {
    if (!req.session?.member) return next();
    return memberController.verifyMember(req, res, next);
  },
};

export default memberController;
