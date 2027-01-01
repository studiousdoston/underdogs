import { PipelineStage } from "mongoose";
import MemberModel from "../../schema/Member.model.js";
import { Member } from "../types/member.js";
import { lookupFields } from "./productLookup.js";
import { containsText } from "./searchText.js";

//* Name and email of the customer behind a review or a message. They are always read from the account,
//* never saved in the entry, so nothing is left of them when the account is deleted

type CustomerField = keyof Pick<Member, "memberNick" | "memberEmail">;

//!----- findCustomerIds -----//
//* The accounts with the search text in one of the fields
export const findCustomerIds = async (
  search: string,
  fields: CustomerField[],
): Promise<unknown[]> =>
  MemberModel.distinct("_id", {
    $or: fields.map((field) => ({ [field]: containsText(search) })),
  }).exec();

//!----- customerStages -----//
//* Adds the fields to an entry with a memberId. Without a member they are missing
export const customerStages = (fields: CustomerField[]): PipelineStage[] => [
  lookupFields(
    MemberModel,
    "memberId",
    Object.fromEntries(fields.map((field) => [field, 1])),
    "member",
  ),
  {
    $addFields: Object.fromEntries(
      fields.map((field) => [field, { $first: `$member.${field}` }]),
    ),
  },
  { $unset: "member" },
];
