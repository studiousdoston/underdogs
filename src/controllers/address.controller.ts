import { Response } from "express";
import mongoose from "mongoose";
import Errors, { HttpCode } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import { AddressInput } from "../libs/types/address.js";
import { SessionRequest } from "../libs/types/member.js";
import AddressService from "../models/Address.service.js";

const addressService = new AddressService();

//!----- getMemberId -----//
//* The member id comes only from the session (set by verifyMember), never from the request
const getMemberId = (req: SessionRequest): string => String(req.member._id);

//!----- toAddressId -----//
//* Rejects ids that can't be a MongoDB ObjectId with a 400
const toAddressId = (value: unknown): string => {
  if (typeof value !== "string" || !mongoose.isValidObjectId(value))
    throw new Errors(HttpCode.BAD_REQUEST, "addressId is not valid");
  return value;
};

//!----- toText -----//
//* Keeps strings (numbers become strings); objects and other types get a 400
const toText = (value: unknown, field: string): string | undefined => {
  if (value === undefined) return undefined;
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  throw new Errors(HttpCode.BAD_REQUEST, `${field} must be text`);
};

//!----- toAddressInput -----//
//* Accepts only the address fields from the body
const toAddressInput = (body: T = {}): AddressInput => ({
  country: toText(body.country, "country"),
  postalCode: toText(body.postalCode, "postalCode"),
  address: toText(body.address, "address"),
  addressDetail: toText(body.addressDetail, "addressDetail"),
  city: toText(body.city, "city"),
  region: toText(body.region, "region"),
});

const addressController: T = {
  //* ------- SPA --------

  //!----- getAddresses -----//
  getAddresses: async (req: SessionRequest, res: Response) => {
    try {
      console.log("getAddresses");
      const result = await addressService.getAddresses(getMemberId(req));
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, getAddresses: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- addAddress -----//
  addAddress: async (req: SessionRequest, res: Response) => {
    try {
      console.log("addAddress");
      const input = toAddressInput(req.body);
      const result = await addressService.addAddress(getMemberId(req), input);
      res.status(HttpCode.CREATED).json({ data: result });
    } catch (err) {
      console.log("Error, addAddress: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- updateAddress -----//
  updateAddress: async (req: SessionRequest, res: Response) => {
    try {
      console.log("updateAddress");
      const addressId = toAddressId(req.params.addressId);
      const input = toAddressInput(req.body);
      const result = await addressService.updateAddress(
        getMemberId(req),
        addressId,
        input,
      );
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, updateAddress: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- deleteAddress -----//
  deleteAddress: async (req: SessionRequest, res: Response) => {
    try {
      console.log("deleteAddress");
      const addressId = toAddressId(req.params.addressId);
      const result = await addressService.deleteAddress(
        getMemberId(req),
        addressId,
      );
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, deleteAddress: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- setDefaultAddress -----//
  setDefaultAddress: async (req: SessionRequest, res: Response) => {
    try {
      console.log("setDefaultAddress");
      const addressId = toAddressId(req.params.addressId);
      const result = await addressService.setDefaultAddress(
        getMemberId(req),
        addressId,
      );
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, setDefaultAddress: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
};

export default addressController;
