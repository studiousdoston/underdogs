import { PipelineStage } from "mongoose";
import {
  ChartPoint,
  SalesChart,
  SalesSum,
  SoldCategory,
  SoldProduct,
  SoldProducts,
} from "../libs/types/home.js";
import {
  ChartTime,
  getChartPeriod,
  getChartStarts,
} from "../libs/utils/chartTime.js";
import { ORDER_AMOUNT_EXPR } from "../libs/utils/orderAmount.js";
import { ORDER_DATE_EXPR, orderDateIn } from "../libs/utils/orderDate.js";
import { roundPrice } from "../libs/utils/price.js";
import { productStages } from "../libs/utils/productLookup.js";
import { Period, SHOP_TIME_ZONE } from "../libs/utils/shopTime.js";
import { SALE_STATUSES } from "../libs/utils/visibleOrders.js";
import OrderModel from "../schema/Order.model.js";
import OrderItemModel from "../schema/OrderItem.model.js";

const BEST_PRODUCTS = 5;

const SUM_FIELDS = {
  amount: { $sum: ORDER_AMOUNT_EXPR },
  orders: { $sum: 1 },
};

//* The sales of the shop: PAID and DELIVERED orders on the day they were paid
class AdminSalesService {
  private readonly orderModel: typeof OrderModel;
  private readonly orderItemModel: typeof OrderItemModel;

  constructor() {
    this.orderModel = OrderModel;
    this.orderItemModel = OrderItemModel;
  }

  //!----- getSum -----//
  public async getSum(period: Period): Promise<SalesSum> {
    const [sum] = await this.orderModel
      .aggregate<SalesSum>([
        this.matchSales(period),
        { $group: { _id: null, ...SUM_FIELDS } },
      ])
      .exec();
    return { amount: roundPrice(sum?.amount ?? 0), orders: sum?.orders ?? 0 };
  }

  //!----- getChart -----//
  public async getChart(time: ChartTime, now: Date): Promise<SalesChart> {
    const sums = await this.sumPerStart(time, now);
    const points = getChartStarts(time, now).map((start) =>
      this.toPoint(start, sums.get(start.getTime())),
    );
    return {
      amount: roundPrice(points.reduce((sum, { amount }) => sum + amount, 0)),
      orders: points.reduce((sum, { orders }) => sum + orders, 0),
      points,
    };
  }

  //!----- getSoldProducts -----//
  //* By what was paid for the items, without shipping
  public async getSoldProducts(
    time: ChartTime,
    now: Date,
  ): Promise<SoldProducts> {
    const [{ best, categories }] = await this.orderModel
      .aggregate<SoldProducts>([
        this.matchSales(getChartPeriod(time, now)),
        ...this.perProductStages(),
        ...productStages(),
        this.bestAndCategoriesStage(),
      ])
      .exec();
    return {
      best: best.map(this.withRoundAmount),
      categories: categories.map(this.withRoundAmount),
    };
  }

  //*     HELPERS     *//
  //!----- matchSales -----//
  private matchSales(period: Period): PipelineStage.Match {
    return {
      $match: { orderStatus: { $in: [...SALE_STATUSES] }, ...orderDateIn(period) },
    };
  }

  //!----- sumPerStart -----//
  //* The start of the day or month in ms -> its sum. Days without sales are missing
  private async sumPerStart(
    time: ChartTime,
    now: Date,
  ): Promise<Map<number, SalesSum>> {
    const start = {
      $dateTrunc: {
        date: ORDER_DATE_EXPR,
        unit: time.unit,
        timezone: SHOP_TIME_ZONE,
      },
    };
    const sums = await this.orderModel
      .aggregate<SalesSum & { _id: Date }>([
        this.matchSales(getChartPeriod(time, now)),
        { $group: { _id: start, ...SUM_FIELDS } },
      ])
      .exec();
    return new Map(sums.map((sum) => [sum._id.getTime(), sum]));
  }

  //!----- toPoint -----//
  private toPoint(start: Date, sum?: SalesSum): ChartPoint {
    return {
      start,
      amount: roundPrice(sum?.amount ?? 0),
      orders: sum?.orders ?? 0,
    };
  }

  //!----- perProductStages -----//
  //* Orders -> one document per sold product. newest: $max compares the date first
  private perProductStages(): PipelineStage[] {
    return [
      { $project: { date: ORDER_DATE_EXPR } },
      {
        $lookup: {
          from: this.orderItemModel.collection.name,
          localField: "_id",
          foreignField: "orderId",
          as: "item",
        },
      },
      { $unwind: "$item" },
      {
        $group: {
          _id: { type: "$item.itemType", id: "$item.productId" },
          amount: {
            $sum: {
              $multiply: ["$item.itemPriceAtPurchase", "$item.itemQuantity"],
            },
          },
          newest: { $max: { date: "$date", name: "$item.itemName" } },
        },
      },
      {
        $project: {
          _id: 0,
          productId: "$_id.id",
          productType: "$_id.type",
          amount: 1,
          orderName: "$newest.name",
        },
      },
    ];
  }

  //!----- bestAndCategoriesStage -----//
  private bestAndCategoriesStage(): PipelineStage.Facet {
    const isDeleted = { $eq: [{ $type: "$product" }, "missing"] };
    return {
      $facet: {
        best: [
          { $sort: { amount: -1, productId: 1 } },
          { $limit: BEST_PRODUCTS },
          {
            $project: {
              productId: 1,
              productType: 1,
              amount: 1,
              name: { $ifNull: ["$product.name", "$orderName"] },
              isDeleted,
            },
          },
        ],
        categories: [
          {
            $group: {
              _id: {
                $cond: [
                  isDeleted,
                  null,
                  { type: "$productType", name: "$product.category" },
                ],
              },
              amount: { $sum: "$amount" },
            },
          },
          { $sort: { amount: -1, _id: 1 } },
          { $project: { _id: 0, category: "$_id", amount: 1 } },
        ],
      },
    };
  }

  //!----- withRoundAmount -----//
  private withRoundAmount<R extends SoldProduct | SoldCategory>(row: R): R {
    return { ...row, amount: roundPrice(row.amount) };
  }
}

export default AdminSalesService;
