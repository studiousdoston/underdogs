import { PipelineStage } from "mongoose";
import { shapeIntoMongooseObjectId } from "../libs/config.js";
import { DEFAULT_GENDER } from "../libs/enums/product.enum.js";
import {
  ProductListPage,
  ProductListQuery,
  ProductRow,
} from "../libs/types/product.js";
import {
  CatalogFields,
  discountedPriceExpr,
  resolveCatalogSort,
  SORT_PRICE_FIELD,
  sortStage,
} from "../libs/utils/catalogQuery.js";
import { countPages, DEFAULT_PAGE_SIZE } from "../libs/utils/pagination.js";
import {
  LIKES_SORT,
  NO_COLLAB,
  ON_SALE,
  STOCK_SORT,
} from "../libs/utils/productList.js";
import { ProductSource } from "../libs/utils/productSources.js";
import LikeModel from "../schema/Likes.model.js";

type Filter = Record<string, unknown>;

//* The admin lists of clothes and accessories
class AdminProductService {
  private readonly likeModel: typeof LikeModel;

  constructor() {
    this.likeModel = LikeModel;
  }

  //!----- getProducts -----//
  //* One page of the list, products in any status. A page past the end gives the last page
  public async getProducts(
    source: ProductSource,
    query: ProductListQuery,
  ): Promise<ProductListPage> {
    const filter = this.toFilter(source, query);
    const total = await source.model.countDocuments(filter).exec();
    const totalPages = countPages(total, DEFAULT_PAGE_SIZE);
    const page = Math.min(query.page, totalPages);

    const rows = await source.model
      .aggregate<ProductRow>([
        { $match: filter },
        this.numbersStage(source),
        ...this.pageStages(source, query.sort, page),
        this.rowStage(source),
      ])
      .exec();
    return { rows, total, page, totalPages };
  }

  //*     HELPERS     *//
  //!----- toFilter -----//
  //* aggregate() doesn't cast strings, so the collab id must be an ObjectId here
  private toFilter(
    { prefix, type }: ProductSource,
    query: ProductListQuery,
  ): Filter {
    const filter: Filter = {};
    if (query.search)
      filter[`${prefix}Name`] = {
        $regex: this.escapeRegex(query.search),
        $options: "i",
      };
    if (query.category) filter[`${prefix}Category`] = query.category;
    if (query.status) filter[`${prefix}Status`] = query.status;
    if (query.collab)
      filter.collabId =
        query.collab === NO_COLLAB
          ? null //* also matches products without the field
          : shapeIntoMongooseObjectId(query.collab);
    if (query.for)
      filter[`${prefix}Gender`] =
        query.for === DEFAULT_GENDER[type]
          ? { $in: [query.for, null] } //* old products without the field have the default
          : query.for;
    if (query.discount)
      filter[`${prefix}Discount`] =
        query.discount === ON_SALE ? { $gt: 0 } : { $not: { $gt: 0 } };
    return filter;
  }

  //!----- escapeRegex -----//
  //* The search is normal text, never a pattern
  private escapeRegex(text: string): string {
    return text.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
  }

  //!----- numbersStage -----//
  //* The price after the discount and the stock of all colors and sizes; a product without colors has 0
  private numbersStage(source: ProductSource): PipelineStage.AddFields {
    return {
      $addFields: {
        [SORT_PRICE_FIELD]: discountedPriceExpr(this.toCatalogFields(source)),
        stock: {
          $sum: {
            $map: {
              input: { $ifNull: [`$${source.prefix}Colors`, []] },
              as: "entry",
              in: { $sum: "$$entry.variants.stock" },
            },
          },
        },
      },
    };
  }

  //!----- toCatalogFields -----//
  private toCatalogFields({ prefix }: ProductSource): CatalogFields {
    return {
      price: `${prefix}Price`,
      discount: `${prefix}Discount`,
      soldNum: `${prefix}SoldNum`,
    };
  }

  //!----- pageStages -----//
  //* Likes are counted for every product only if they decide the order, else for the shown ones
  private pageStages(
    source: ProductSource,
    sort: string,
    page: number,
  ): PipelineStage[] {
    const paging: PipelineStage[] = [
      this.toSortStage(source, sort),
      { $skip: (page - 1) * DEFAULT_PAGE_SIZE },
      { $limit: DEFAULT_PAGE_SIZE },
    ];
    const likes = this.likesStages();
    return sort === LIKES_SORT ? [...likes, ...paging] : [...paging, ...likes];
  }

  //!----- toSortStage -----//
  //* _id is always the last key, so equal values keep a fixed order over all pages
  private toSortStage(source: ProductSource, sort: string): PipelineStage.Sort {
    if (sort === LIKES_SORT) return { $sort: { likes: -1, _id: -1 } };
    if (sort === STOCK_SORT) return { $sort: { stock: 1, _id: -1 } };
    return sortStage(resolveCatalogSort(sort), this.toCatalogFields(source));
  }

  //!----- likesStages -----//
  private likesStages(): PipelineStage[] {
    return [
      {
        $lookup: {
          from: this.likeModel.collection.name,
          localField: "_id",
          foreignField: "productId",
          as: "likes",
        },
      },
      { $addFields: { likes: { $size: "$likes" } } },
    ];
  }

  //!----- rowStage -----//
  //* The same names for both types, and only what the table shows
  private rowStage({ prefix, type }: ProductSource): PipelineStage.Project {
    const colors = { $ifNull: [`$${prefix}Colors`, []] };
    return {
      $project: {
        name: `$${prefix}Name`,
        image: {
          $arrayElemAt: [
            { $ifNull: [{ $arrayElemAt: [`$${prefix}Colors.images`, 0] }, []] },
            0,
          ],
        },
        category: `$${prefix}Category`,
        collabId: 1,
        gender: { $ifNull: [`$${prefix}Gender`, DEFAULT_GENDER[type]] },
        colors: { $map: { input: colors, as: "entry", in: "$$entry.color" } },
        price: `$${prefix}Price`,
        salePrice: `$${SORT_PRICE_FIELD}`,
        discount: { $ifNull: [`$${prefix}Discount`, 0] },
        stock: 1,
        sold: { $ifNull: [`$${prefix}SoldNum`, 0] },
        likes: 1,
        status: `$${prefix}Status`,
      },
    };
  }
}

export default AdminProductService;
