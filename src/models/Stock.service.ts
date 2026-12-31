import { ClientSession, Model } from "mongoose";
import { AccessoryStatus } from "../libs/enums/accessory.enum.js";
import { ClothStatus } from "../libs/enums/cloth.enum.js";
import { ItemType } from "../libs/enums/order.enum.js";
import { OrderItem } from "../libs/types/order.js";
import AccessoryModel from "../schema/Accessory.model.js";
import ClothModel from "../schema/Cloth.model.js";

//* Model and field names of a product type, so the stock logic is written only once
interface StockFields {
  model: Model<any>;
  active: Record<string, string>;
  soldNum: string;
  colors: string;
}

//* The stock of an order item: its color and its size inside the product.
//* Every change is ONE atomic update, always inside the caller's transaction
class StockService {
  private readonly fields: Record<ItemType, StockFields>;

  constructor() {
    this.fields = {
      [ItemType.CLOTH]: {
        model: ClothModel,
        active: { clothStatus: ClothStatus.ACTIVE },
        soldNum: "clothSoldNum",
        colors: "clothColors",
      },
      [ItemType.ACCESSORY]: {
        model: AccessoryModel,
        active: { accessoryStatus: AccessoryStatus.ACTIVE },
        soldNum: "accessorySoldNum",
        colors: "accessoryColors",
      },
    };
  }

  //!----- takeStock -----//
  //* Only from an ACTIVE product whose color and size has enough left; false if nothing matched
  public async takeStock(
    item: OrderItem,
    session: ClientSession,
  ): Promise<boolean> {
    const { model, active, soldNum, colors } = this.fields[item.itemType];
    const { itemColor, itemSize, itemQuantity } = item;

    const result = await model
      .updateOne(
        {
          _id: item.productId,
          ...active,
          [colors]: {
            $elemMatch: {
              color: itemColor,
              variants: {
                $elemMatch: { size: itemSize, stock: { $gte: itemQuantity } },
              },
            },
          },
        },
        {
          $inc: {
            [soldNum]: itemQuantity,
            [`${colors}.$[entry].variants.$[variant].stock`]: -itemQuantity,
          },
        },
        {
          session,
          arrayFilters: [
            { "entry.color": itemColor },
            { "variant.size": itemSize },
          ],
        },
      )
      .exec();
    return result.matchedCount > 0;
  }

  //!----- returnStock -----//
  //* Reverse of takeStock, whatever the product's status is now; false if the color or size is gone
  public async returnStock(
    item: OrderItem,
    session: ClientSession,
  ): Promise<boolean> {
    return item.itemColor
      ? this.returnToColor(item, session)
      : this.returnToFirstColor(item, session);
  }

  //!----- returnToColor -----//
  private async returnToColor(
    item: OrderItem,
    session: ClientSession,
  ): Promise<boolean> {
    const { model, soldNum, colors } = this.fields[item.itemType];
    const { itemColor, itemSize, itemQuantity } = item;

    const result = await model
      .updateOne(
        {
          _id: item.productId,
          [colors]: {
            $elemMatch: { color: itemColor, "variants.size": itemSize },
          },
        },
        {
          $inc: {
            [soldNum]: -itemQuantity,
            [`${colors}.$[entry].variants.$[variant].stock`]: itemQuantity,
          },
        },
        {
          session,
          arrayFilters: [
            { "entry.color": itemColor },
            { "variant.size": itemSize },
          ],
        },
      )
      .exec();
    return result.matchedCount > 0;
  }

  //!----- returnToFirstColor -----//
  //* Orders from before the colors have no itemColor
  private async returnToFirstColor(
    item: OrderItem,
    session: ClientSession,
  ): Promise<boolean> {
    const { model, soldNum, colors } = this.fields[item.itemType];
    const { itemSize, itemQuantity } = item;

    const result = await model
      .updateOne(
        { _id: item.productId, [`${colors}.0.variants.size`]: itemSize },
        {
          $inc: {
            [soldNum]: -itemQuantity,
            [`${colors}.0.variants.$[variant].stock`]: itemQuantity,
          },
        },
        { session, arrayFilters: [{ "variant.size": itemSize }] },
      )
      .exec();
    return result.matchedCount > 0;
  }
}

export default StockService;
