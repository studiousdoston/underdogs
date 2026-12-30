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

//!----- sessionExists -----//
//* Asks the store, because req.session was loaded before a possible logout
const sessionExists = (req: SessionRequest): Promise<boolean> =>
  new Promise((resolve, reject) => {
    req.sessionStore.get(req.sessionID, (err, session) =>
      err ? reject(err) : resolve(Boolean(session)),
    );
  });

//!----- saveSession -----//
const saveSession = (req: SessionRequest): Promise<void> =>
  new Promise((resolve, reject) => {
    req.session.save((err) => (err ? reject(err) : resolve()));
  });

//!----- dropSession -----//
//* Removes req.session, so express-session doesn't save or touch it when the response ends
const dropSession = (req: SessionRequest): Promise<void> =>
  new Promise((resolve, reject) => {
    req.session.destroy((err) => (err ? reject(err) : resolve()));
  });

//!----- saveSessionMember -----//
//* GET /member/me reads the member from the session, so it must be saved before we answer.
//* After a logout during this request nothing is saved: save() would bring the login back
const saveSessionMember = async (
  req: SessionRequest,
  member: Member,
): Promise<void> => {
  if (!(await sessionExists(req))) return dropSession(req);

  req.session.member = member;
  await saveSession(req);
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
