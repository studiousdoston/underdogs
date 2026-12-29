import { ObjectId } from "mongoose";
import { SettingKey } from "../enums/setting.enum.js";

export interface Setting {
  _id: ObjectId;
  settingKey: SettingKey;
  shippingFee: number;
  freeShippingFrom: number;
  createdAt: Date;
  updatedAt: Date;
}

//* What the admin form sends and what the storefront reads
export interface ShippingSettings {
  shippingFee: number;
  freeShippingFrom: number;
}
