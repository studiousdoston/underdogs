import { ClientSession } from "mongoose";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { SettingKey } from "../libs/enums/setting.enum.js";
import { Setting, ShippingSettings } from "../libs/types/setting.js";
import { withValidationErrors } from "../libs/utils/handleMongooseError.js";
import { roundPrice } from "../libs/utils/price.js";
import SettingModel from "../schema/Setting.model.js";

//* Used until the admin saves settings for the first time (or the fee abroad, added later)
const DEFAULT_SHIPPING: ShippingSettings = {
  shippingFee: 4,
  shippingFeeAbroad: 20,
  freeShippingFrom: 70,
};

class SettingService {
  private readonly settingModel: typeof SettingModel;

  constructor() {
    this.settingModel = SettingModel;
  }

  //!----- getSettings -----//
  //* Returns the saved shipping settings, or the defaults if none are saved yet
  //* (inside the transaction when a session is given)
  public async getSettings(session?: ClientSession): Promise<ShippingSettings> {
    const setting = await this.settingModel
      .findOne({ settingKey: SettingKey.STORE })
      .session(session ?? null)
      .lean()
      .exec();
    if (!setting) return { ...DEFAULT_SHIPPING };

    return this.toShippingSettings(setting);
  }

  //!----- updateSettings -----//
  //* Creates or updates the single STORE document with rounded amounts
  public async updateSettings(
    input: ShippingSettings,
  ): Promise<ShippingSettings> {
    const setting = await withValidationErrors(
      this.settingModel
        .findOneAndUpdate(
          { settingKey: SettingKey.STORE },
          { $set: this.roundAmounts(input) },
          { upsert: true, runValidators: true, returnDocument: "after" },
        )
        .lean()
        .exec(),
    );
    if (!setting) throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);

    return this.toShippingSettings(setting);
  }

  //!----- roundAmounts -----//
  //* Rounds the amounts to cents before saving
  private roundAmounts(input: ShippingSettings): ShippingSettings {
    return {
      shippingFee: roundPrice(input.shippingFee),
      shippingFeeAbroad: roundPrice(input.shippingFeeAbroad),
      freeShippingFrom: roundPrice(input.freeShippingFrom),
    };
  }

  //!----- toShippingSettings -----//
  //* Keeps only the public numbers from a settings document
  private toShippingSettings(setting: Setting): ShippingSettings {
    return {
      shippingFee: setting.shippingFee,
      shippingFeeAbroad:
        setting.shippingFeeAbroad ?? DEFAULT_SHIPPING.shippingFeeAbroad,
      freeShippingFrom: setting.freeShippingFrom,
    };
  }
}

export default SettingService;
