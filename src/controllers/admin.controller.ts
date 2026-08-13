import { NextFunction, Request, Response } from "express";
import { T } from "../libs/types/common.js";
import { AdminRequest, LoginInput, MemberInput } from "../libs/types/member.js";
import { MemberType } from "../libs/enums/member.enum.js";
import Errors, { Message } from "../libs/utils/Errors.js";
import MemberService from "../models/Member.service.js";

const memberService = new MemberService();
const adminController: T = {
  //!----- goHome -----//
  goHome: (req: Request, res: Response) => {
    try {
      console.log("goHome");
      res.render("home");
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
  processSignup: async (req: AdminRequest, res: Response) => {
    try {
      console.log("processSignup");
      console.log("req.body: ", req.body);
      const newMember: MemberInput = req.body;
      newMember.memberType = MemberType.ADMIN; //? <-
      const result = await memberService.processSignup(newMember);

      // //TODO SESSIONS AUTHENTICATION
      // req.session.member = result;
      // req.session.save(() => {
      //   res.redirect("/admin/product/all");
      // });
      res.json(result);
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
  processLogin: async (req: AdminRequest, res: Response) => {
    try {
      console.log("processLogin");
      console.log("req.body: ", req.body);

      const input: LoginInput = req.body;
      const result = await memberService.processLogin(input);
      //TODO SESSIONS AUTHENTICATION
      //console.log(result);
      // req.session.member = result;
      // req.session.save(() => {
      //   res.redirect("/admin/product/all");
      // });
      res.json(result);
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
};

export default adminController;
