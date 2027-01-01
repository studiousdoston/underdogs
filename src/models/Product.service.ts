import { Model } from "mongoose";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { Cloth } from "../libs/types/cloth.js";
import ClothModel from "../schema/Cloth.model.js";
import { shapeIntoMongooseObjectId } from "../libs/config.js";
import AccessoryModel from "../schema/Accessory.model.js";
import { Accessory } from "../libs/types/accessory.js";
import CollabModel from "../schema/Collab.model.js";
import { Collab } from "../libs/types/collab.js";
import { Product } from "../libs/types/product.js";
import { ClothStatus } from "../libs/enums/cloth.enum.js";
import { AccessoryStatus } from "../libs/enums/accessory.enum.js";
import { ProductType } from "../libs/enums/like.enum.js";
import { DEFAULT_GENDER, ProductGender } from "../libs/enums/product.enum.js";
import {
  buildCatalogFilter,
  buildCatalogPipeline,
  CatalogFields,
  CatalogParams,
} from "../libs/utils/catalogQuery.js";
import { withCollabPhotos } from "../libs/utils/collabPhotos.js";
import { fitsPerson } from "../libs/utils/productGender.js";
import { getProductSource } from "../libs/utils/productSources.js";
import { containsText } from "../libs/utils/searchText.js";

const CLOTHES = getProductSource("cloth");
const ACCESSORIES = getProductSource("accessory");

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

  //* COLLABS
  //!----- getAllCollabs -----//
  public async getAllCollabs(): Promise<Collab[]> {
    const result = await this.collabModel.find().exec();
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return result;
  }

  //* ------- SPA --------

  //* Home Page
  //!----- getBestSellers -----//
  //* person: only products that fit them
  public async getBestSellers(
    limit = 8,
    person?: ProductGender,
  ): Promise<Product[]> {
    const [clothes, accessories] = await Promise.all([
      this.clothModel
        .find({
          clothStatus: ClothStatus.ACTIVE,
          ...fitsPerson(CLOTHES, person),
        })
        .sort({ clothSoldNum: -1 })
        .limit(limit)
        .lean()
        .exec(),
      this.accessoryModel
        .find({
          accessoryStatus: AccessoryStatus.ACTIVE,
          ...fitsPerson(ACCESSORIES, person),
        })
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
  //* person: only products that fit them
  public async getNewDrops(
    limit = 8,
    person?: ProductGender,
  ): Promise<Product[]> {
    const [clothes, accessories] = await Promise.all([
      this.clothModel
        .find({
          clothStatus: ClothStatus.ACTIVE,
          ...fitsPerson(CLOTHES, person),
        })
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean()
        .exec(),
      this.accessoryModel
        .find({
          accessoryStatus: AccessoryStatus.ACTIVE,
          ...fitsPerson(ACCESSORIES, person),
        })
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

    return withCollabPhotos(collabs);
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
    const condition = containsText(query);

    const [clothes, accessories] = await Promise.all([
      this.clothModel
        .find({
          clothStatus: ClothStatus.ACTIVE,
          $or: [{ clothName: condition }, { clothDescription: condition }],
        })
        .limit(limit)
        .lean()
        .exec(),
      this.accessoryModel
        .find({
          accessoryStatus: AccessoryStatus.ACTIVE,
          $or: [
            { accessoryName: condition },
            { accessoryDescription: condition },
          ],
        })
        .limit(limit)
        .lean()
        .exec(),
    ]);

    return [...clothes, ...accessories].slice(0, limit);
  }

  //* Accessories Page

  //!----- getAccessories -----//
  public async getAccessories(
    params: CatalogParams,
  ): Promise<{ data: Accessory[]; total: number }> {
    return this.getCatalogPage(
      this.accessoryModel,
      buildCatalogFilter(ACCESSORIES, params),
      ACCESSORY_FIELDS,
      params,
    );
  }

  //!----- getClothes -----//
  public async getClothes(
    params: CatalogParams,
  ): Promise<{ data: Cloth[]; total: number }> {
    return this.getCatalogPage(
      this.clothModel,
      buildCatalogFilter(CLOTHES, params),
      CLOTH_FIELDS,
      params,
    );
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
  //* Same category, and only products that also fit the same person. Unisex products show all
  public async getRelatedProducts(
    product: Product,
    limit = 4,
  ): Promise<Product[]> {
    const excludeId = product._id;

    if ("clothCategory" in product) {
      const person = product.clothGender ?? DEFAULT_GENDER[ProductType.CLOTH];
      return this.clothModel
        .find({
          clothCategory: product.clothCategory,
          clothStatus: ClothStatus.ACTIVE,
          _id: { $ne: excludeId },
          ...fitsPerson(CLOTHES, person),
        })
        .limit(limit)
        .lean()
        .exec();
    }

    const person =
      product.accessoryGender ?? DEFAULT_GENDER[ProductType.ACCESSORY];
    return this.accessoryModel
      .find({
        accessoryCategory: product.accessoryCategory,
        accessoryStatus: AccessoryStatus.ACTIVE,
        _id: { $ne: excludeId },
        ...fitsPerson(ACCESSORIES, person),
      })
      .limit(limit)
      .lean()
      .exec();
  }
}
export default ProductService;
