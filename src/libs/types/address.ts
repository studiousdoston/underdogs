import { ObjectId } from "mongoose";
import { Country } from "../enums/country.enum.js";

export interface MemberAddress {
  _id: ObjectId;
  country: Country; // missing in old documents; AddressService always fills it in
  postalCode?: string; // always there for KR
  address: string;
  addressDetail?: string;
  city?: string; // always there outside KR
  region?: string;
  isDefault: boolean;
}

//* Texts from the body; AddressService checks them
export interface AddressInput {
  country?: string;
  postalCode?: string;
  address?: string;
  addressDetail?: string;
  city?: string;
  region?: string;
}
