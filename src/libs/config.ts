export const MORGAN_FORMAT = `:method :url :response-time  [ :status] \n`;

export const AUTH_TIMER = 24;

//* Session cookies. Logout must clear them with the same name and options
export const ADMIN_COOKIE = "admin.sid";
export const MEMBER_COOKIE = "user.sid";
export const SESSION_COOKIE_OPTIONS = {
  path: "/",
  httpOnly: true,
  secure: false,
  sameSite: "lax",
} as const;

import mongoose from "mongoose";

export const shapeIntoMongooseObjectId = (target: any) => {
  return typeof target === "string"
    ? new mongoose.Types.ObjectId(target)
    : target;
};
