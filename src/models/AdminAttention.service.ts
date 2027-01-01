import { PipelineStage } from "mongoose";
import {
  LowStock,
  StockGroup,
  StockRow,
  UnansweredReviews,
} from "../libs/types/home.js";
import { isActiveProduct } from "../libs/utils/catalogQuery.js";
import {
  getProductSource,
  PRODUCT_TYPES,
  ProductSource,
} from "../libs/utils/productSources.js";
import {
  LOW_UNANSWERED_QUERY,
  UNANSWERED_QUERY,
} from "../libs/utils/reviewList.js";
import AdminReviewService from "./AdminReview.service.js";

const ALMOST_GONE = 3; // 1 to 3 left
const SHOWN_ROWS = 3;

//* What one query finds. A count is an empty list if there is nothing
type Count = { total: number }[];
interface StockParts {
  almostGone: StockRow[];
  almostGoneCount: Count;
  soldOut: StockRow[];
  soldOutCount: Count;
}

//* "Needs attention" on the admin home: what the admin should do something about
class AdminAttentionService {
  private readonly adminReviewService: AdminReviewService;

  constructor() {
    this.adminReviewService = new AdminReviewService();
  }

  //!----- getUnansweredReviews -----//
  //* Visible reviews without a reply
  public async getUnansweredReviews(): Promise<UnansweredReviews> {
    const [all, low] = await Promise.all([
      this.adminReviewService.countReviews(UNANSWERED_QUERY),
      this.adminReviewService.countReviews(LOW_UNANSWERED_QUERY),
    ]);
    return { low, others: Math.max(0, all - low) }; //* a review may come in between the two
  }

  //!----- getLowStock -----//
  //* Every color and size of the ACTIVE products of both types, in one query
  public async getLowStock(): Promise<LowStock> {
    const [first, ...others] = PRODUCT_TYPES.map(getProductSource);
    const [parts] = await first.model
      .aggregate<StockParts>([
        ...this.lowStockStages(first),
        ...others.map((source) => this.unionStage(source)),
        this.groupsStage(),
      ])
      .exec();
    return {
      almostGone: this.toGroup(parts.almostGone, parts.almostGoneCount),
      soldOut: this.toGroup(parts.soldOut, parts.soldOutCount),
    };
  }

  //*     HELPERS     *//
  //!----- lowStockStages -----//
  //* One StockRow per color and size with few or no pieces
  private lowStockStages({ type, prefix }: ProductSource) {
    return [
      { $match: isActiveProduct(prefix) },
      { $project: { name: `$${prefix}Name`, entry: `$${prefix}Colors` } },
      { $unwind: "$entry" },
      { $unwind: "$entry.variants" },
      { $match: { "entry.variants.stock": { $lte: ALMOST_GONE } } },
      {
        $project: {
          _id: 0,
          productId: "$_id",
          productType: { $literal: type },
          name: 1,
          color: "$entry.color",
          size: "$entry.variants.size",
          stock: "$entry.variants.stock",
        },
      },
    ];
  }

  //!----- unionStage -----//
  private unionStage(source: ProductSource): PipelineStage.UnionWith {
    return {
      $unionWith: {
        coll: source.model.collection.name,
        pipeline: this.lowStockStages(source),
      },
    };
  }

  //!----- groupsStage -----//
  //* The lowest first; the other keys only keep a fixed order
  private groupsStage(): PipelineStage.Facet {
    const left = { $match: { stock: { $gt: 0 } } };
    const none = { $match: { stock: { $lte: 0 } } };
    const firstRows = [
      { $sort: { stock: 1, name: 1, productId: 1, color: 1, size: 1 } as const },
      { $limit: SHOWN_ROWS },
    ];
    return {
      $facet: {
        almostGone: [left, ...firstRows],
        almostGoneCount: [left, { $count: "total" }],
        soldOut: [none, ...firstRows],
        soldOutCount: [none, { $count: "total" }],
      },
    };
  }

  //!----- toGroup -----//
  private toGroup(rows: StockRow[], count: Count): StockGroup {
    return { rows, more: (count[0]?.total ?? 0) - rows.length };
  }
}

export default AdminAttentionService;
