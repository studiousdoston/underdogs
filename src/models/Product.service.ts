import mongoose, { Model } from "mongoose";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { Cloth, ClothInput, ClothUpdateInput } from "../libs/types/cloth.js";
import ClothModel from "../schema/Cloth.model.js";
import {
  HandleMongooseError,
  withValidationErrors,
} from "../libs/utils/handleMongooseError.js";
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
import { ClothCategory, ClothStatus } from "../libs/enums/cloth.enum.js";
import {
  AccessoryCategory,
  AccessoryStatus,
} from "../libs/enums/accessory.enum.js";
import {
  buildCatalogPipeline,
  CatalogFields,
  CatalogParams,
  CatalogSort,
} from "../libs/utils/catalogQuery.js";

//* Update options: return the new doc and apply schema rules (e.g. discount 0-90)
const VALIDATED_UPDATE = { returnDocument: "after", runValidators: true } as const;

//* Catalog sort fields per product type
const CLOTH_FIELDS: CatalogFields = {
  price: "clothPrice",
  discount: "clothDiscount",
  soldNum: "clothSoldNum",
};
const ACCESSORY_FIELDS: CatalogFields = {
  price: "accessoryPrice",
  discount: "accessoryDiscount",
  soldNum: "accessorySoldNum",
};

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
    const result = await withValidationErrors(
      this.clothModel
        .findOneAndUpdate({ _id: objectId }, input, VALIDATED_UPDATE)
        .exec(),
    );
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
    const result = await withValidationErrors(
      this.accessoryModel
        .findOneAndUpdate({ _id: objectId }, input, VALIDATED_UPDATE)
        .exec(),
    );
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
    } catch (err: any) {
      //* If slug already exists, retrieve and return the existing collab
      if (err.code === 11000) {
        const existingCollab = await this.collabModel
          .findOne({ collabSlug: input.collabSlug })
          .exec();
        if (existingCollab) return existingCollab;
      }
      if (err instanceof mongoose.Error.ValidationError) {
        HandleMongooseError(err);
      }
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

  //* ------- SPA --------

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
    const collabs = await this.collabModel
      .find({ isActive: true })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()
      .exec();

    return Promise.all(
      collabs.map(async (collab) => {
        if (collab.collabImage) return collab;

        const [cloth, accessory] = await Promise.all([
          this.clothModel
            .findOne({ collabId: collab._id, clothStatus: ClothStatus.ACTIVE })
            .select("clothImages")
            .lean()
            .exec(),
          this.accessoryModel
            .findOne({
              collabId: collab._id,
              accessoryStatus: AccessoryStatus.ACTIVE,
            })
            .select("accessoryImages")
            .lean()
            .exec(),
        ]);

        const fallbackImage =
          cloth?.clothImages?.[0] ?? accessory?.accessoryImages?.[0];
        return { ...collab, collabImage: fallbackImage };
      }),
    );
  }

  //!----- getProductsByCollab -----//
  public async getProductsByCollab(collabSlug: string): Promise<Product[]> {
    const collab = await this.collabModel
      .findOne({ collabSlug, isActive: true })
      .lean()
      .exec();

    if (!collab) {
      throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    }

    const [clothes, accessories] = await Promise.all([
      this.clothModel
        .find({ collabId: collab._id, clothStatus: ClothStatus.ACTIVE })
        .lean()
        .exec(),
      this.accessoryModel
        .find({ collabId: collab._id, accessoryStatus: AccessoryStatus.ACTIVE })
        .lean()
        .exec(),
    ]);

    return [...clothes, ...accessories];
  }

  //* SEARCH MECHANISM
  //!----- searchProducts -----//
  public async searchProducts(query: string, limit = 6): Promise<Product[]> {
    const regex = new RegExp(query, "i");

    const [clothes, accessories] = await Promise.all([
      this.clothModel
        .find({
          clothStatus: ClothStatus.ACTIVE,
          $or: [{ clothName: regex }, { clothDescription: regex }],
        })
        .limit(limit)
        .lean()
        .exec(),
      this.accessoryModel
        .find({
          accessoryStatus: AccessoryStatus.ACTIVE,
          $or: [{ accessoryName: regex }, { accessoryDescription: regex }],
        })
        .limit(limit)
        .lean()
        .exec(),
    ]);

    return [...clothes, ...accessories].slice(0, limit);
  }

  //* Accessories Page

  //!----- getAccessories -----//
  public async getAccessories(params: {
    sort?: CatalogSort;
    category?: AccessoryCategory;
    page?: number;
    limit?: number;
  }): Promise<{ data: Accessory[]; total: number }> {
    const filter: Record<string, unknown> = {
      accessoryStatus: AccessoryStatus.ACTIVE,
    };
    if (params.category) filter.accessoryCategory = params.category;

    return this.getCatalogPage(
      this.accessoryModel,
      filter,
      ACCESSORY_FIELDS,
      params,
    );
  }

  //!----- getClothes -----//
  public async getClothes(params: {
    sort?: CatalogSort;
    category?: ClothCategory;
    page?: number;
    limit?: number;
  }): Promise<{ data: Cloth[]; total: number }> {
    const filter: Record<string, unknown> = { clothStatus: ClothStatus.ACTIVE };
    if (params.category) filter.clothCategory = params.category;

    return this.getCatalogPage(this.clothModel, filter, CLOTH_FIELDS, params);
  }

  //!----- getCatalogPage -----//
  //* One page of products plus the total count for the same filter
  private async getCatalogPage<T>(
    model: Model<T>,
    filter: Record<string, unknown>,
    fields: CatalogFields,
    params: CatalogParams,
  ): Promise<{ data: T[]; total: number }> {
    const [data, total] = await Promise.all([
      model.aggregate<T>(buildCatalogPipeline(filter, fields, params)).exec(),
      model.countDocuments(filter).exec(),
    ]);

    return { data, total };
  }

  //* Product Page
  //!----- getProductById -----//
  public async getProductById(id: string): Promise<Product> {
    const productId = shapeIntoMongooseObjectId(id);

    const cloth = await this.clothModel.findById(productId).lean().exec();
    if (cloth) return cloth;

    const accessory = await this.accessoryModel
      .findById(productId)
      .lean()
      .exec();
    if (accessory) return accessory;

    throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
  }

  //!----- getRelatedProducts -----//
  public async getRelatedProducts(
    product: Product,
    limit = 4,
  ): Promise<Product[]> {
    const excludeId = product._id;

    if ("clothCategory" in product) {
      return this.clothModel
        .find({
          clothCategory: product.clothCategory,
          clothStatus: ClothStatus.ACTIVE,
          _id: { $ne: excludeId },
        })
        .limit(limit)
        .lean()
        .exec();
    }

    return this.accessoryModel
      .find({
        accessoryCategory: product.accessoryCategory,
        accessoryStatus: AccessoryStatus.ACTIVE,
        _id: { $ne: excludeId },
      })
      .limit(limit)
      .lean()
      .exec();
  }
}
export default ProductService;
