import mongoose from "mongoose";
import { shapeIntoMongooseObjectId } from "../config.js";
import Errors, { HttpCode, Message } from "../Errors.js";
import { Order } from "../types/order.js";

//!----- toOrderObjectId -----//
//* An order id from the URL that isn't a valid ObjectId can't match any order: 404
export const toOrderObjectId = (orderId: string): Order["_id"] => {
  if (!mongoose.isObjectIdOrHexString(orderId)) {
    throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
  }
  return shapeIntoMongooseObjectId(orderId);
};
