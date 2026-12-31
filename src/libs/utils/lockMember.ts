import { ClientSession } from "mongoose";
import MemberModel from "../../schema/Member.model.js";
import { shapeIntoMongooseObjectId } from "../config.js";
import Errors, { HttpCode, Message } from "../Errors.js";

//!----- lockMember -----//
//* Writes to the member, so deleting the account at the same moment conflicts with this transaction
//* and one of the two retries. Only reading the member would not conflict.
//* $inc always changes the document (a write without a change would not conflict);
//* updatedAt stays as it is
export const lockMember = async (
  memberId: string,
  session: ClientSession,
): Promise<void> => {
  const result = await MemberModel.updateOne(
    { _id: shapeIntoMongooseObjectId(memberId) },
    { $inc: { __v: 1 } },
    { session, timestamps: false },
  ).exec();
  if (result.matchedCount === 0)
    throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
};
