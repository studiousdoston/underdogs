import mongoose, { Schema } from "mongoose";
import { SettingKey } from "../libs/enums/setting.enum.js";
import { Setting } from "../libs/types/setting.js";

const settingSchema = new Schema<Setting>(
  {
    settingKey: {
      type: String,
      enum: Object.values(SettingKey),
      default: SettingKey.STORE,
      required: true,
      unique: true,
    },
    shippingFee: {
      type: Number,
      required: true,
      min: 0,
    },
    //* Not required: older documents don't have it (SettingService uses the default)
    shippingFeeAbroad: {
      type: Number,
      min: 0,
    },
    freeShippingFrom: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  {
    timestamps: true,
    collection: "settings",
  },
);

const SettingModel = mongoose.model<Setting>("Setting", settingSchema);

export default SettingModel;
