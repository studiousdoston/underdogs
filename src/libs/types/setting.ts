import { ObjectId } from "mongoose";
import { SettingKey } from "../enums/setting.enum.js";

export interface Setting {
  _id: ObjectId;
  settingKey: SettingKey;
  shippingFee: number;
  shippingFeeAbroad?: number; // missing in older documents
  freeShippingFrom: number;
  createdAt: Date;
  updatedAt: Date;
}

//* What the admin form sends and what the storefront reads
export interface ShippingSettings {
  shippingFee: number; // in Korea
  shippingFeeAbroad: number;
  freeShippingFrom: number; // only for Korea
}
