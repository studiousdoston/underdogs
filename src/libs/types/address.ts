import { ObjectId } from "mongoose";

export interface MemberAddress {
  _id: ObjectId;
  postalCode: string;
  address: string;
  addressDetail?: string;
  isDefault: boolean;
}

export interface AddressInput {
  postalCode?: string;
  address?: string;
  addressDetail?: string;
}
