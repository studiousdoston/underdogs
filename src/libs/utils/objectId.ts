import mongoose from "mongoose";
import { shapeIntoMongooseObjectId } from "../config.js";
import Errors, { HttpCode, Message } from "../Errors.js";
import { Order } from "../types/order.js";

//!----- isObjectIdText -----//
//* For raw values from the URL or body: only a 24-character hex text, never an object or a number
export const isObjectIdText = (value: unknown): value is string =>
  typeof value === "string" && mongoose.isObjectIdOrHexString(value);

//!----- toIdOrNotFound -----//
//* An id from the URL that isn't a valid ObjectId can't match anything: 404
export const toIdOrNotFound = (id: unknown): Order["_id"] => {
  if (!isObjectIdText(id))
    throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
  return shapeIntoMongooseObjectId(id);
};

//!----- toOrderObjectId -----//
export const toOrderObjectId = (orderId: string): Order["_id"] =>
  toIdOrNotFound(orderId);
