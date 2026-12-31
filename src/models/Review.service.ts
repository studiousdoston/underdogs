import mongoose, { ClientSession, HydratedDocument } from "mongoose";
import { shapeIntoMongooseObjectId } from "../libs/config.js";
import { ProductType } from "../libs/enums/like.enum.js";
import { FORMER_CUSTOMER } from "../libs/enums/member.enum.js";
import { OrderStatus } from "../libs/enums/order.enum.js";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { OrderItem } from "../libs/types/order.js";
import {
  NewReviewInput,
  OwnReview,
  ProductReviewPage,
  PublicReview,
  Review,
  ReviewInput,
} from "../libs/types/review.js";
import { isDuplicateKey } from "../libs/utils/duplicateKey.js";
import { badRequest } from "../libs/utils/inputChecks.js";
import { lockMember } from "../libs/utils/lockMember.js";
import {
  findNewPhotos,
  NewPhotoPaths,
  withNewPhotos,
} from "../libs/utils/newPhotos.js";
import { toIdOrNotFound } from "../libs/utils/objectId.js";
import { DEFAULT_PAGE_SIZE } from "../libs/utils/pagination.js";
import { deletePhotos } from "../libs/utils/photoFile.js";
import { findSourceByType } from "../libs/utils/productSources.js";
import { toNewReviewInput, toReviewInput } from "../libs/utils/reviewInput.js";
import MemberModel from "../schema/Member.model.js";
import OrderModel from "../schema/Order.model.js";
import OrderItemModel from "../schema/OrderItem.model.js";
import ReviewModel from "../schema/Review.model.js";
import ProductService from "./Product.service.js";
import ReviewRatingService from "./ReviewRating.service.js";

const PHOTO_FOLDER = "uploads/reviews";
const NOT_DELIVERED = "You can review this product after it is delivered.";
const ALREADY_REVIEWED = "You have already reviewed this product.";
const HIDDEN_REVIEW =
  "This review was hidden by the store and can't be deleted.";
const WRONG_PHOTO = "A photo doesn't belong to this review.";

//* The reviews of a product, and writing the own review. The page "my reviews" is in MyReviews.service.ts
class ReviewService {
  private readonly reviewModel: typeof ReviewModel;
  private readonly orderModel: typeof OrderModel;
  private readonly orderItemModel: typeof OrderItemModel;
  private readonly memberModel: typeof MemberModel;
  private readonly productService: ProductService;
  private readonly ratingService: ReviewRatingService;

  constructor() {
    this.reviewModel = ReviewModel;
    this.orderModel = OrderModel;
    this.orderItemModel = OrderItemModel;
    this.memberModel = MemberModel;
    this.productService = new ProductService();
    this.ratingService = new ReviewRatingService();
  }

  //!----- getProductReviews -----//
  //* One page of the visible reviews, newest first. A page past the end is empty
  public async getProductReviews(
    id: unknown,
    page: number,
    onlyWithPhotos: boolean,
  ): Promise<ProductReviewPage> {
    const productId = toIdOrNotFound(id);
    await this.productService.getProductById(String(productId)); //* 404 if there is none
    const filter = {
      productId,
      isHidden: false,
      ...(onlyWithPhotos && { "reviewPhotos.0": { $exists: true } }),
    };

    const [data, total, summary] = await Promise.all([
      this.findPublicReviews(filter, page),
      this.reviewModel.countDocuments(filter).exec(),
      this.ratingService.getSummary(productId),
    ]);
    return { data, total, summary };
  }

  //!----- createReview -----//
  //* json: the raw text from the form; files: "new:0" is the first one
  public async createReview(
    memberId: string,
    json: unknown,
    files: Buffer[],
  ): Promise<OwnReview> {
    const input = toNewReviewInput(json);
    return withNewPhotos(
      PHOTO_FOLDER,
      findNewPhotos([input], files),
      (newPaths) => this.insertReview(memberId, input, newPaths),
    );
  }

  //!----- updateReview -----//
  //* Replaces rating, text, photos, height and weight. The files of removed photos are deleted after the save
  public async updateReview(
    memberId: string,
    id: unknown,
    json: unknown,
    files: Buffer[],
  ): Promise<OwnReview> {
    const input = toReviewInput(json);
    const { review, removedPhotos } = await withNewPhotos(
      PHOTO_FOLDER,
      findNewPhotos([input], files),
      (newPaths) => this.replaceReview(memberId, id, input, newPaths),
    );
    await deletePhotos(PHOTO_FOLDER, removedPhotos);
    return review;
  }

  //!----- deleteReview -----//
  //* Not a hidden one: written again, it would be visible
  public async deleteReview(memberId: string, id: unknown): Promise<void> {
    const photos = await mongoose.connection.transaction(async (session) => {
      await lockMember(memberId, session);
      const review = await this.findOwnReview(memberId, id, session);
      if (review.isHidden) throw badRequest(HIDDEN_REVIEW);

      await this.ratingService.changeReviews(review, session, () =>
        review.deleteOne({ session }).exec(),
      );
      return [...review.reviewPhotos];
    });
    await deletePhotos(PHOTO_FOLDER, photos);
  }

  //!----- removePersonalData -----//
  //* For a deleted account, in its transaction: stars and text stay. Returns the photos for deletePhotoFiles
  public async removePersonalData(
    memberId: Review["memberId"],
    session: ClientSession,
  ): Promise<string[]> {
    const reviews = await this.reviewModel
      .find({ memberId })
      .select("reviewPhotos")
      .session(session)
      .lean()
      .exec();
    await this.reviewModel
      .updateMany(
        { memberId },
        {
          $set: { reviewPhotos: [] },
          $unset: { reviewHeight: "", reviewWeight: "" },
        },
        { session, timestamps: false },
      )
      .exec();
    return reviews.flatMap(({ reviewPhotos }) => reviewPhotos);
  }

  //!----- deletePhotoFiles -----//
  //* Only after the transaction succeeded
  public async deletePhotoFiles(photos: string[]): Promise<void> {
    await deletePhotos(PHOTO_FOLDER, photos);
  }

  //*     HELPERS     *//
  //!----- findPublicReviews -----//
  //* Only the listed fields leave the database. A deleted member has no nick anymore
  private async findPublicReviews(
    filter: Record<string, unknown>,
    page: number,
  ): Promise<PublicReview[]> {
    return this.reviewModel
      .aggregate<PublicReview>([
        { $match: filter },
        { $sort: { createdAt: -1, _id: -1 } },
        { $skip: (page - 1) * DEFAULT_PAGE_SIZE },
        { $limit: DEFAULT_PAGE_SIZE },
        {
          $lookup: {
            from: this.memberModel.collection.name,
            localField: "memberId",
            foreignField: "_id",
            pipeline: [{ $project: { memberNick: 1 } }],
            as: "member",
          },
        },
        {
          $project: {
            memberNick: {
              $ifNull: [{ $first: "$member.memberNick" }, FORMER_CUSTOMER],
            },
            reviewRating: 1,
            reviewText: 1,
            reviewPhotos: 1,
            reviewHeight: 1,
            reviewWeight: 1,
            reviewColor: 1,
            reviewSize: 1,
            reviewReply: 1,
            createdAt: 1,
          },
        },
      ])
      .exec();
  }

  //!----- insertReview -----//
  private async insertReview(
    memberId: string,
    input: NewReviewInput,
    newPaths: NewPhotoPaths,
  ): Promise<OwnReview> {
    try {
      return await mongoose.connection.transaction(async (session) => {
        await lockMember(memberId, session);
        const item = await this.findDeliveredItem(memberId, input, session);
        const product = await this.findProductKey(item, session);
        await this.assertNotReviewed(memberId, item, session);

        return this.ratingService.changeReviews(product, session, async () => {
          const [review] = await this.reviewModel.create(
            [
              {
                ...product,
                memberId: shapeIntoMongooseObjectId(memberId),
                reviewColor: item.itemColor,
                reviewSize: item.itemSize,
                ...this.toFields(input, [], newPaths),
              },
            ],
            { session },
          );
          return this.toOwnReview(review);
        });
      });
    } catch (err) {
      if (isDuplicateKey(err)) throw badRequest(ALREADY_REVIEWED);
      throw err;
    }
  }

  //!----- replaceReview -----//
  //* Color, size, isHidden and the reply stay as they are
  private async replaceReview(
    memberId: string,
    id: unknown,
    input: ReviewInput,
    newPaths: NewPhotoPaths,
  ): Promise<{ review: OwnReview; removedPhotos: string[] }> {
    return mongoose.connection.transaction(async (session) => {
      await lockMember(memberId, session);
      const review = await this.findOwnReview(memberId, id, session);
      const oldPhotos = [...review.reviewPhotos];
      const fields = this.toFields(input, oldPhotos, newPaths);

      await this.ratingService.changeReviews(review, session, () =>
        review.set(fields).save({ session }),
      );
      return {
        review: this.toOwnReview(review),
        removedPhotos: oldPhotos.filter(
          (photo) => !fields.reviewPhotos.includes(photo),
        ),
      };
    });
  }

  //!----- toFields -----//
  //* Only these fields come from the customer. undefined removes the field
  private toFields(
    input: ReviewInput,
    ownPhotos: string[],
    newPaths: NewPhotoPaths,
  ) {
    return {
      reviewRating: input.rating,
      reviewText: input.text,
      reviewHeight: input.height,
      reviewWeight: input.weight,
      reviewPhotos: input.photos.map((photo) => {
        const path = newPaths.get(photo);
        if (path) return path;
        if (!ownPhotos.includes(photo)) throw badRequest(WRONG_PHOTO);
        return photo;
      }),
    };
  }

  //!----- findDeliveredItem -----//
  //* The same 404 for an unknown item and someone else's
  private async findDeliveredItem(
    memberId: string,
    { orderItemId }: NewReviewInput,
    session: ClientSession,
  ): Promise<OrderItem> {
    const item = await this.orderItemModel
      .findById(orderItemId)
      .session(session)
      .lean<OrderItem>()
      .exec();
    const order =
      item &&
      (await this.orderModel
        .findOne({
          _id: item.orderId,
          memberId: shapeIntoMongooseObjectId(memberId),
        })
        .select("orderStatus")
        .session(session)
        .lean()
        .exec());
    if (!order) throw this.notFound();
    if (order.orderStatus !== OrderStatus.DELIVERED)
      throw badRequest(NOT_DELIVERED);
    return item;
  }

  //!----- findProductKey -----//
  //* The product can be in any status, but it must still exist
  private async findProductKey(
    { productId, itemType }: OrderItem,
    session: ClientSession,
  ): Promise<Pick<Review, "productId" | "productType">> {
    const productType = ProductType[itemType];
    const product = await findSourceByType(productType)
      .model.exists({ _id: productId })
      .session(session)
      .exec();
    if (!product) throw this.notFound();
    return { productId, productType };
  }

  //!----- assertNotReviewed -----//
  private async assertNotReviewed(
    memberId: string,
    { productId }: OrderItem,
    session: ClientSession,
  ): Promise<void> {
    const review = await this.reviewModel
      .exists({ memberId: shapeIntoMongooseObjectId(memberId), productId })
      .session(session)
      .exec();
    if (review) throw badRequest(ALREADY_REVIEWED);
  }

  //!----- findOwnReview -----//
  //* The same 404 for an unknown review and someone else's
  private async findOwnReview(
    memberId: string,
    id: unknown,
    session: ClientSession,
  ): Promise<HydratedDocument<Review>> {
    const review = await this.reviewModel
      .findOne({
        _id: toIdOrNotFound(id),
        memberId: shapeIntoMongooseObjectId(memberId),
      })
      .session(session)
      .exec();
    if (!review) throw this.notFound();
    return review;
  }

  //!----- toOwnReview -----//
  private toOwnReview(review: HydratedDocument<Review>): OwnReview {
    const { memberId, __v, ...own } = review.toObject();
    return own as OwnReview;
  }

  //!----- notFound -----//
  private notFound(): Errors {
    return new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
  }
}

export default ReviewService;
