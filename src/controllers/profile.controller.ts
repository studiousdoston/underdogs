import { Response } from "express";
import Errors, { HttpCode } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import { Member, ProfileInput, SessionRequest } from "../libs/types/member.js";
import ProfileService from "../models/Profile.service.js";

const profileService = new ProfileService();

//!----- getMemberId -----//
//* The member id comes only from the session (set by verifyMember), never from the request
const getMemberId = (req: SessionRequest): string => String(req.member._id);

//!----- toProfileInput -----//
//* Accepts only memberNick and memberPhone from the body
const toProfileInput = (body: T = {}): ProfileInput => ({
  memberNick: body.memberNick,
  memberPhone: body.memberPhone,
});

//!----- saveSessionMember -----//
//* GET /member/me reads the member from the session, so it must be saved before we answer
const saveSessionMember = (
  req: SessionRequest,
  member: Member,
): Promise<void> => {
  req.session.member = member;
  return new Promise((resolve, reject) => {
    req.session.save((err) => (err ? reject(err) : resolve()));
  });
};

const profileController: T = {
  //* ------- SPA --------

  //!----- updateProfile -----//
  updateProfile: async (req: SessionRequest, res: Response) => {
    try {
      console.log("updateProfile");
      const input = toProfileInput(req.body);
      const result = await profileService.updateProfile(
        getMemberId(req),
        input,
      );
      await saveSessionMember(req, result);
      res.status(HttpCode.OK).json({ member: result });
    } catch (err) {
      console.log("Error, updateProfile: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- updatePhoto -----//
  updatePhoto: async (req: SessionRequest, res: Response) => {
    try {
      console.log("updatePhoto");
      const result = await profileService.updatePhoto(
        getMemberId(req),
        req.file?.buffer,
      );
      await saveSessionMember(req, result);
      res.status(HttpCode.OK).json({ member: result });
    } catch (err) {
      console.log("Error, updatePhoto: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- deletePhoto -----//
  deletePhoto: async (req: SessionRequest, res: Response) => {
    try {
      console.log("deletePhoto");
      const result = await profileService.deletePhoto(getMemberId(req));
      await saveSessionMember(req, result);
      res.status(HttpCode.OK).json({ member: result });
    } catch (err) {
      console.log("Error, deletePhoto: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
};

export default profileController;
