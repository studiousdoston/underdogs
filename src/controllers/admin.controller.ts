import { NextFunction, Request, Response } from "express";
import { T } from "../libs/types/common.js";
import {
  SessionRequest,
  ExtendedRequest,
  LoginInput,
  MemberInput,
} from "../libs/types/member.js";
import { MemberType } from "../libs/enums/member.enum.js";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { ADMIN_COOKIE, SESSION_COOKIE_OPTIONS } from "../libs/config.js";
import MemberService from "../models/Member.service.js";

const memberService = new MemberService();
const adminController: T = {
  //!----- goHome -----//
  goHome: (req: SessionRequest, res: Response) => {
    try {
      console.log("goHome");
      res.render("home", { member: req.session?.member });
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
  getUsers: async (req: Request, res: Response) => {
    try {
      console.log("getUsers");
      const result = await memberService.getUsers();

      res.render("users", { users: result });
    } catch (err) {
      console.log("Error, getUsers: ", err);
      res.redirect("/admin/login");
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
