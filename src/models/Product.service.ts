import mongoose from "mongoose";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { Cloth, ClothInput, ClothUpdateInput } from "../libs/types/cloth.js";
import ClothModel from "../schema/Cloth.model.js";
import { HandleMongooseError } from "../libs/utils/handleMongooseError.js";
import { shapeIntoMongooseObjectId } from "../libs/config.js";
import AccessoryModel from "../schema/Accessory.model.js";
import {
  Accessory,
  AccessoryInput,
  AccessoryUpdateInput,
} from "../libs/types/accessory.js";
import { validateAccessorySizesForCategory } from "../libs/utils/accessorySizeValidator.js";
import CollabModel from "../schema/Collab.model.js";
import {
  Collab,
  CollabInput,
  CollabUpdateInput,
} from "../libs/types/collab.js";
import { Product } from "../libs/types/product.js";
import { ClothStatus } from "../libs/enums/cloth.enum.js";
import { AccessoryStatus } from "../libs/enums/accessory.enum.js";

class ProductService {
  private readonly clothModel: typeof ClothModel;
  private readonly accessoryModel: typeof AccessoryModel;
  private readonly collabModel: typeof CollabModel;

  constructor() {
    this.clothModel = ClothModel;
    this.accessoryModel = AccessoryModel;
    this.collabModel = CollabModel;
  }

  //* ------- SSR --------

  //* CLOTHES
  //!----- getAllClothes -----//
  public async getAllClothes(): Promise<Cloth[]> {
    const result = await this.clothModel.find().exec();
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result;
  }

  //!----- createNewCloths -----//
  public async createNewCloth(input: ClothInput): Promise<Cloth> {
    try {
      return await this.clothModel.create(input);
    } catch (err) {
      if (err instanceof mongoose.Error.ValidationError)
        HandleMongooseError(err);
      console.error("ERROR, model: createNewCloth:", err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
  }

  //!----- updateChosenCloth -----//
  public async updateChosenCloth(
    id: string,
    input: ClothUpdateInput,
  ): Promise<Cloth> {
    const objectId = shapeIntoMongooseObjectId(id);
    const result = await this.clothModel
      .findOneAndUpdate({ _id: objectId }, input, { returnDocument: "after" })
      .exec();
    if (!result) throw new Errors(HttpCode.NOT_MODIFIED, Message.UPDATE_FAILED);

    return result;
  }

  //* ACCESSORIES
  //!----- getAllAccessories -----//
  public async getAllAccessories(): Promise<Accessory[]> {
    const result = await this.accessoryModel.find().exec();
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result;
  }
  //!----- createNewAccessory -----//
  public async createNewAccessory(input: AccessoryInput): Promise<Accessory> {
    //* Size validator funtion for accessory categories
    validateAccessorySizesForCategory(
      input.accessoryCategory,
      input.accessoryVariants,
    );
    try {
      return await this.accessoryModel.create(input);
    } catch (err) {
      if (err instanceof mongoose.Error.ValidationError)
        HandleMongooseError(err);
      console.error("ERROR, model: createNewAccessory:", err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
  }
  //!----- updateChosenAccessory -----//
  public async updateChosenAccessory(
    id: string,
    input: AccessoryUpdateInput,
  ): Promise<Accessory> {
    const objectId = shapeIntoMongooseObjectId(id);
    const result = await this.accessoryModel
      .findOneAndUpdate({ _id: objectId }, input, { returnDocument: "after" })
      .exec();
    if (!result) throw new Errors(HttpCode.NOT_MODIFIED, Message.UPDATE_FAILED);

    return result;
  }

  //* COLLABS
  //!----- getAllCollabs -----//
  public async getAllCollabs(): Promise<Collab[]> {
    const result = await this.collabModel.find().exec();
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result;
  }

  //!----- createNewCollab -----//
  public async createNewCollab(input: CollabInput): Promise<Collab> {
    try {
      return await this.collabModel.create(input);
    } catch (err) {
      if (err instanceof mongoose.Error.ValidationError)
        HandleMongooseError(err);
      console.error("ERROR, model: createNewCollab:", err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
  }

  //!----- updateChosenCollab -----//
  public async updateChosenCollab(
    id: string,
    input: CollabUpdateInput,
  ): Promise<Collab> {
    const objectId = shapeIntoMongooseObjectId(id);
    const result = await this.collabModel
      .findOneAndUpdate({ _id: objectId }, input, { returnDocument: "after" })
      .exec();
    if (!result) throw new Errors(HttpCode.NOT_MODIFIED, Message.UPDATE_FAILED);

    return result;
  }

  //* Home Page
  //!----- getBestSellers -----//
  public async getBestSellers(limit = 8): Promise<Product[]> {
    const [clothes, accessories] = await Promise.all([
      this.clothModel
        .find({ clothStatus: ClothStatus.ACTIVE })
        .sort({ clothSoldNum: -1 })
        .limit(limit)
        .lean()
        .exec(),
      this.accessoryModel
        .find({ accessoryStatus: AccessoryStatus.ACTIVE })
        .sort({ accessorySoldNum: -1 })
        .limit(limit)
        .lean()
        .exec(),
    ]);
    const getSoldNum = (item: Product): number =>
      "clothSoldNum" in item ? item.clothSoldNum : item.accessorySoldNum;

    return [...clothes, ...accessories]
      .sort((a, b) => (getSoldNum(b) ?? 0) - (getSoldNum(a) ?? 0))
      .slice(0, limit);
  }
  //!----- getNewDrops -----//
  public async getNewDrops(limit = 8): Promise<Product[]> {
    const [clothes, accessories] = await Promise.all([
      this.clothModel
        .find({ clothStatus: ClothStatus.ACTIVE })
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean()
        .exec(),
      this.accessoryModel
        .find({ accessoryStatus: AccessoryStatus.ACTIVE })
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean()
        .exec(),
    ]);
    return [...clothes, ...accessories]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  //!----- getCollections -----//
  public async getCollections(limit = 8): Promise<Collab[]> {
    return this.collabModel
      .find({ isActive: true })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()
      .exec();
  }

  //!----- getProductsByCollab -----//
  public async getProductsByCollab(collabId: string): Promise<Product[]> {
    const collabObjectId = shapeIntoMongooseObjectId(collabId);

    const [clothes, accessories] = await Promise.all([
      this.clothModel
        .find({ 
          collabId: collabObjectId,
          clothStatus: ClothStatus.ACTIVE 
        })
        .lean()
        .exec(),
      this.accessoryModel
        .find({
          collabId: collabObjectId,
          accessoryStatus: AccessoryStatus.ACTIVE,
        })
        .lean()
        .exec(),
    ]);

    return [...clothes, ...accessories];
  }
}
export default ProductService;
