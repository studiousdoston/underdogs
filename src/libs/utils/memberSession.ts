import { Response } from "express";
import { MEMBER_COOKIE, SESSION_COOKIE_OPTIONS } from "../config.js";
import { SessionRequest } from "../types/member.js";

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

//!----- destroySession -----//
//* Also removes req.session, so express-session doesn't save or touch it when the response ends
const destroySession = (req: SessionRequest): Promise<void> =>
  new Promise((resolve, reject) => {
    req.session.destroy((err) => (err ? reject(err) : resolve()));
  });

//!----- endSession -----//
//* Deletes the session from the store and the cookie from the browser
export const endSession = async (
  req: SessionRequest,
  res: Response,
): Promise<void> => {
  await destroySession(req);
  res.clearCookie(MEMBER_COOKIE, SESSION_COOKIE_OPTIONS);
};

//!----- dropEndedSession -----//
//* For slow requests: after a logout during this request, express-session must not touch the session
export const dropEndedSession = async (req: SessionRequest): Promise<void> => {
  if (!(await sessionExists(req))) await destroySession(req);
};

//!----- savePasswordDate -----//
//* Keeps this device logged in after a password change.
//* After a logout during this request nothing is saved: save() would bring the login back
export const savePasswordDate = async (
  req: SessionRequest,
  passwordChangedAt: number,
): Promise<void> => {
  if (!(await sessionExists(req))) return destroySession(req);

  req.session.passwordChangedAt = passwordChangedAt;
  await saveSession(req);
};
