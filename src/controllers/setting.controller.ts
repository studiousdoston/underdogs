import { Request, Response } from "express";
import { COUNTRY_CODES } from "../libs/enums/country.enum.js";
import Errors, { HttpCode } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import { ShippingSettings } from "../libs/types/setting.js";
import SettingService from "../models/Setting.service.js";

const settingService = new SettingService();

//!----- toAmount -----//
//* Form value -> number; empty or non-numeric values are rejected with a 400
const toAmount = (value: unknown, field: string): number => {
  const isEmpty =
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.trim() === "");
  const amount = Number(value);
  if (isEmpty || typeof value === "boolean" || !Number.isFinite(amount)) {
    throw new Errors(HttpCode.BAD_REQUEST, `${field} must be a number`);
  }
  return amount;
};

//!----- toShippingInput -----//
//* Accepts only the three amounts from the request body
const toShippingInput = (body: T): ShippingSettings => ({
  shippingFee: toAmount(body.shippingFee, "shippingFee"),
  shippingFeeAbroad: toAmount(body.shippingFeeAbroad, "shippingFeeAbroad"),
  freeShippingFrom: toAmount(body.freeShippingFrom, "freeShippingFrom"),
});

const settingController: T = {
  //* ------- SSR --------

  //!----- getSettingsPage -----//
  getSettingsPage: async (req: Request, res: Response) => {
    try {
      console.log("getSettingsPage");
      const settings = await settingService.getSettings();
      res.render("settings", { settings });
    } catch (err) {
      console.log("ERROR: getSettingsPage", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- updateSettings -----//
  updateSettings: async (req: Request, res: Response) => {
    try {
      console.log("updateSettings");
      const input = toShippingInput(req.body);
      const result = await settingService.updateSettings(input);
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("ERROR: updateSettings", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //* ------- SPA --------

  //!----- getCountries -----//
  //* Codes only; the storefront writes the names itself
  getCountries: (req: Request, res: Response) => {
    res.status(HttpCode.OK).json({ data: COUNTRY_CODES });
  },

  //!----- getShipping -----//
  getShipping: async (req: Request, res: Response) => {
    try {
      const result = await settingService.getSettings();
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, getShipping: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
};

export default settingController;
