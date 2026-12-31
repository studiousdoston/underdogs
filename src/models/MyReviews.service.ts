import { shapeIntoMongooseObjectId } from "../libs/config.js";
import { ProductType } from "../libs/enums/like.enum.js";
import { OrderStatus } from "../libs/enums/order.enum.js";
import { ProductColor } from "../libs/enums/product.enum.js";
import { T } from "../libs/types/common.js";
import { OrderItem } from "../libs/types/order.js";
import { ColorEntry, SizeStock } from "../libs/types/product.js";
import {
  MyReviews,
  OwnReview,
  ProductToReview,
  ReviewedProduct,
} from "../libs/types/review.js";
import { findSourceByType } from "../libs/utils/productSources.js";
import OrderModel from "../schema/Order.model.js";
import OrderItemModel from "../schema/OrderItem.model.js";
import ReviewModel from "../schema/Review.model.js";

//* id -> the product, with the fields name and colors for both types
interface ProductInfo {
  productType: ProductType;
  name: string;
  colors: ColorEntry<SizeStock>[];
}
type Products = Map<string, ProductInfo>;

//* The page "my reviews" of a customer: what is reviewed and what can be
class MyReviewsService {
  private readonly reviewModel: typeof ReviewModel;
  private readonly orderModel: typeof OrderModel;
  private readonly orderItemModel: typeof OrderItemModel;

  constructor() {
    this.reviewModel = ReviewModel;
    this.orderModel = OrderModel;
    this.orderItemModel = OrderItemModel;
  }

  //!----- getMyReviews -----//
  public async getMyReviews(memberId: string): Promise<MyReviews> {
    const [reviews, delivered] = await Promise.all([
      this.findReviews(memberId),
      this.findDeliveredItems(memberId),
    ]);
    const items = this.keepNotReviewed(delivered, reviews);
    const products = await this.findProducts([
      ...reviews,
      ...items.map(({ productId, itemType }) => ({
        productId,
        productType: ProductType[itemType],
      })),
    ]);

    return {
      reviews: reviews.map((review) => ({
        ...review,
        product: this.toProduct(products, review.productId, review.reviewColor),
      })),
      toReview: items.flatMap((item) => this.toProductToReview(products, item)),
    };
  }

  //*     HELPERS     *//
  //!----- findReviews -----//
  //* Newest first, hidden ones too
  private async findReviews(memberId: string): Promise<OwnReview[]> {
    return this.reviewModel
      .find({ memberId: shapeIntoMongooseObjectId(memberId) })
      .select("-memberId -__v")
      .sort({ createdAt: -1, _id: -1 })
      .lean<OwnReview[]>()
      .exec();
  }

  //!----- findDeliveredItems -----//
  //* Items of the newest order first
  private async findDeliveredItems(memberId: string): Promise<OrderItem[]> {
    const orders = await this.orderModel
      .find({
        memberId: shapeIntoMongooseObjectId(memberId),
        orderStatus: OrderStatus.DELIVERED,
      })
      .select("_id")
      .sort({ orderPaidAt: -1, createdAt: -1, _id: -1 })
      .lean()
      .exec();
    const items = await this.orderItemModel
      .find({ orderId: { $in: orders.map(({ _id }) => _id) } })
      .sort({ _id: -1 })
      .lean<OrderItem[]>()
      .exec();

    const places = new Map(orders.map(({ _id }, index) => [String(_id), index]));
    const getPlace = (item: OrderItem) => places.get(String(item.orderId)) ?? 0;
    return items.sort((a, b) => getPlace(a) - getPlace(b));
  }

  //!----- keepNotReviewed -----//
  //* Each product once, with its newest item
  private keepNotReviewed(
    items: OrderItem[],
    reviews: OwnReview[],
  ): OrderItem[] {
    const seen = new Set(reviews.map(({ productId }) => String(productId)));
    return items.filter(({ productId }) => {
      const id = String(productId);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }

  //!----- findProducts -----//
  //* In any status, one query per product type
  private async findProducts(
    keys: Pick<OwnReview, "productId" | "productType">[],
  ): Promise<Products> {
    const lists = await Promise.all(
      Object.values(ProductType).map(async (productType) => {
        const { model, prefix } = findSourceByType(productType);
        const ids = keys
          .filter((key) => key.productType === productType)
          .map(({ productId }) => productId);
        const products = await model
          .find({ _id: { $in: ids } })
          .select(`${prefix}Name ${prefix}Colors`)
          .lean<T[]>()
          .exec();
        return products.map((product): [string, ProductInfo] => [
          String(product._id),
          {
            productType,
            name: product[`${prefix}Name`],
            colors: product[`${prefix}Colors`] ?? [],
          },
        ]);
      }),
    );
    return new Map(lists.flat());
  }

  //!----- toProduct -----//
  private toProduct(
    products: Products,
    _id: OwnReview["productId"],
    color?: ProductColor,
  ): ReviewedProduct | null {
    const product = products.get(String(_id));
    if (!product) return null;

    const { productType, name, colors } = product;
    const entry = colors.find((entry) => entry.color === color) ?? colors[0];
    return { _id, productType, name, image: entry?.images[0] ?? null };
  }

  //!----- toProductToReview -----//
  //* Empty if the product is gone: it can't be reviewed anymore
  private toProductToReview(
    products: Products,
    { _id, productId, itemColor, itemSize }: OrderItem,
  ): ProductToReview[] {
    const product = this.toProduct(products, productId, itemColor);
    return product ? [{ orderItemId: _id, itemColor, itemSize, product }] : [];
  }
}

export default MyReviewsService;
