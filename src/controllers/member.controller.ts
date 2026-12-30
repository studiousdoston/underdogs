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
import MemberService from "../models/Member.service.js";
import { MemberType } from "../libs/enums/member.enum.js";
//* MemberType enum, used to force USER on storefront signup

const memberService = new MemberService();

//!----- toPasswordInput -----//
const toPasswordInput = (body: T = {}): PasswordInput => ({
  currentPassword: body.currentPassword,
  newPassword: body.newPassword,
});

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
      const result = await memberService.login(input);

      //* session store
      req.session.member = result;
      req.session.save(() => {
        res.status(HttpCode.CREATED).json({ member: result });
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
      await memberService.changePassword(String(req.member._id), input);
      res.status(HttpCode.OK).json({ data: { changed: true } });
    } catch (err) {
      console.log("Error, changePassword: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //! ----- verifyMember -----//
  verifyMember: (req: SessionRequest, res: Response, next: NextFunction) => {
    if (req.session?.member) {
      req.member = req.session.member;
      next();
    } else {
      res
        .status(HttpCode.UNAUTHORIZED)
        .json(new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED));
    }
  },
};

export default memberController;
