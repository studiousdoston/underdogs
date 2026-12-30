import { PipelineStage } from "mongoose";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { shapeIntoMongooseObjectId } from "../libs/config.js";
import { ProductType } from "../libs/enums/like.enum.js";
import { ClothStatus } from "../libs/enums/cloth.enum.js";
import { AccessoryStatus } from "../libs/enums/accessory.enum.js";
import { Like, LikeStatus } from "../libs/types/like.js";
import { Product } from "../libs/types/product.js";
import { LikeCounts } from "../libs/utils/adminSort.js";
import LikeModel from "../schema/Likes.model.js";
import ClothModel from "../schema/Cloth.model.js";
import AccessoryModel from "../schema/Accessory.model.js";

const DUPLICATE_KEY = 11000;

type ObjectId = Like["productId"];
type LikedPage = { data: Product[]; total: { count: number }[] };

class LikeService {
  private readonly likeModel: typeof LikeModel;
  private readonly clothModel: typeof ClothModel;
  private readonly accessoryModel: typeof AccessoryModel;

  constructor() {
    this.likeModel = LikeModel;
    this.clothModel = ClothModel;
    this.accessoryModel = AccessoryModel;
  }

  //!----- likeProduct -----//
  //* Saves one like per member and product; liking again changes nothing
  public async likeProduct(
    memberId: string,
    productId: string,
  ): Promise<LikeStatus> {
    const id: ObjectId = shapeIntoMongooseObjectId(productId);
    const productType = await this.findActiveProductType(id);
    await this.upsertLike(shapeIntoMongooseObjectId(memberId), id, productType);
    return { productId: String(id), liked: true };
  }

  //!----- unlikeProduct -----//
  //* Removes the like if there is one; works for products in any status
  public async unlikeProduct(
    memberId: string,
    productId: string,
  ): Promise<LikeStatus> {
    const id: ObjectId = shapeIntoMongooseObjectId(productId);
    await this.likeModel
      .deleteOne({ memberId: shapeIntoMongooseObjectId(memberId), productId: id })
      .exec();
    return { productId: String(id), liked: false };
  }

  //!----- getLikedIds -----//
  //* Ids of the ACTIVE products the member liked, newest like first
  public async getLikedIds(memberId: string): Promise<string[]> {
    const likes = await this.likeModel
      .aggregate<{ productId: ObjectId }>([
        ...this.likesOfMemberStages(memberId),
        ...this.activeProductStages(),
        { $project: { _id: 0, productId: 1 } },
      ])
      .exec();
    return likes.map((like) => String(like.productId));
  }

  //!----- getLikedProducts -----//
  //* One page of liked ACTIVE products (clothes and accessories mixed), newest like first
  public async getLikedProducts(
    memberId: string,
    page: number,
    limit: number,
  ): Promise<{ data: Product[]; total: number }> {
    const [result] = await this.likeModel
      .aggregate<LikedPage>([
        ...this.likesOfMemberStages(memberId),
        ...this.activeProductStages(),
        this.pageFacetStage(page, limit),
      ])
      .exec();
    return { data: result?.data ?? [], total: result?.total[0]?.count ?? 0 };
  }

  //!----- getLikeCounts -----//
  //* productId -> number of likes for one product type, products in any status (admin only)
  public async getLikeCounts(productType: ProductType): Promise<LikeCounts> {
    const groups = await this.likeModel
      .aggregate<{ _id: ObjectId; count: number }>([
        { $match: { productType } },
        { $group: { _id: "$productId", count: { $sum: 1 } } },
      ])
      .exec();
    return Object.fromEntries(
      groups.map((group) => [String(group._id), group.count]),
    );
  }

  //!----- findActiveProductType -----//
  //* CLOTH or ACCESSORY, decided by where an ACTIVE product with this id exists; 404 otherwise
  private async findActiveProductType(id: ObjectId): Promise<ProductType> {
    const [cloth, accessory] = await Promise.all([
      this.clothModel.exists({ _id: id, clothStatus: ClothStatus.ACTIVE }).exec(),
      this.accessoryModel
        .exists({ _id: id, accessoryStatus: AccessoryStatus.ACTIVE })
        .exec(),
    ]);
    if (cloth) return ProductType.CLOTH;
    if (accessory) return ProductType.ACCESSORY;
    throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
  }

  //!----- upsertLike -----//
  //* Inserts the like only if it's missing; a parallel insert (duplicate key) also counts as liked
  private async upsertLike(
    memberId: ObjectId,
    productId: ObjectId,
    productType: ProductType,
  ): Promise<void> {
    try {
      await this.likeModel
        .updateOne(
          { memberId, productId },
          { $setOnInsert: { productType } },
          { upsert: true },
        )
        .exec();
    } catch (err) {
      if (!this.isDuplicateKeyError(err)) throw err;
    }
  }

  //!----- isDuplicateKeyError -----//
  private isDuplicateKeyError(err: unknown): boolean {
    return (err as { code?: unknown })?.code === DUPLICATE_KEY;
  }

  //!----- likesOfMemberStages -----//
  //* aggregate() doesn't cast strings, so memberId must already be an ObjectId here
  private likesOfMemberStages(memberId: string): PipelineStage[] {
    return [
      { $match: { memberId: shapeIntoMongooseObjectId(memberId) } },
      { $sort: { createdAt: -1, _id: -1 } },
    ];
  }

  //!----- activeProductStages -----//
  //* Puts the liked product into "product"; likes of deleted or not ACTIVE products are dropped
  private activeProductStages(): PipelineStage[] {
    return [
      this.productLookupStage(
        this.clothModel.collection.name,
        ProductType.CLOTH,
        { clothStatus: ClothStatus.ACTIVE },
        "cloth",
      ),
      this.productLookupStage(
        this.accessoryModel.collection.name,
        ProductType.ACCESSORY,
        { accessoryStatus: AccessoryStatus.ACTIVE },
        "accessory",
      ),
      {
        $addFields: {
          product: {
            $arrayElemAt: [{ $concatArrays: ["$cloth", "$accessory"] }, 0],
          },
        },
      },
      { $match: { product: { $exists: true } } },
    ];
  }

  //!----- productLookupStage -----//
  //* Finds the liked product in one collection, only if the like's type and the status fit
  private productLookupStage(
    from: string,
    productType: ProductType,
    activeFilter: Record<string, string>,
    as: string,
  ): PipelineStage.Lookup {
    return {
      $lookup: {
        from,
        let: { productId: "$productId", productType: "$productType" },
        pipeline: [
          {
            $match: {
              ...activeFilter,
              $expr: {
                $and: [
                  { $eq: ["$_id", "$$productId"] },
                  { $eq: ["$$productType", productType] },
                ],
              },
            },
          },
          { $limit: 1 },
        ],
        as,
      },
    };
  }

  //!----- pageFacetStage -----//
  //* The page of products (as stored, like the catalog lists) and the count of all showable likes
  private pageFacetStage(page: number, limit: number): PipelineStage.Facet {
    return {
      $facet: {
        data: [
          { $skip: (page - 1) * limit },
          { $limit: limit },
          { $replaceRoot: { newRoot: "$product" } },
        ],
        total: [{ $count: "count" }],
      },
    };
  }
}

export default LikeService;
