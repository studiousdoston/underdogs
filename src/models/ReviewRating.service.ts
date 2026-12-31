import { ClientSession } from "mongoose";
import { Review, ReviewSummary } from "../libs/types/review.js";
import { shapeIntoMongooseObjectId } from "../libs/config.js";
import { findSourceByType } from "../libs/utils/productSources.js";
import { toRatingFields, toSummary } from "../libs/utils/reviewSummary.js";
import ReviewModel from "../schema/Review.model.js";

type ReviewedProductKey = Pick<Review, "productId" | "productType">;

//* The average and the number of reviews on the product.
//* Every change of a review (also hiding it) goes through changeReviews
class ReviewRatingService {
  private readonly reviewModel: typeof ReviewModel;

  constructor() {
    this.reviewModel = ReviewModel;
  }

  //!----- changeReviews -----//
  //* Does the change and counts again, in the caller's transaction. The product is written first: two changes
  //* at once then always conflict and one retries, also if the average would stay the same
  public async changeReviews<R>(
    product: ReviewedProductKey,
    session: ClientSession,
    change: () => Promise<R>,
  ): Promise<R> {
    await this.lockProduct(product, session);
    const result = await change();
    await this.saveRating(product, session);
    return result;
  }

  //!----- getSummary -----//
  //* Of a product. Hidden reviews don't count
  public async getSummary(
    productId: Review["productId"] | string,
    session?: ClientSession,
  ): Promise<ReviewSummary> {
    return this.summarize(
      { productId: shapeIntoMongooseObjectId(productId), isHidden: false },
      session,
    );
  }

  //!----- getMemberSummary -----//
  //* Of a customer, for the admin only: hidden reviews count too
  public async getMemberSummary(memberId: string): Promise<ReviewSummary> {
    return this.summarize({ memberId: shapeIntoMongooseObjectId(memberId) });
  }

  //*     HELPERS     *//
  //!----- summarize -----//
  //* aggregate() doesn't cast strings: ids in the filter must be ObjectIds
  private async summarize(
    filter: Record<string, unknown>,
    session?: ClientSession,
  ): Promise<ReviewSummary> {
    const ratings = await this.reviewModel
      .aggregate<{ rating: number; count: number }>([
        { $match: filter },
        { $group: { _id: "$reviewRating", count: { $sum: 1 } } },
        { $project: { _id: 0, rating: "$_id", count: 1 } },
      ])
      .session(session ?? null)
      .exec();
    return toSummary(ratings);
  }

  //!----- lockProduct -----//
  //* $inc always changes the document; updatedAt stays as it is
  private async lockProduct(
    { productId, productType }: ReviewedProductKey,
    session: ClientSession,
  ): Promise<void> {
    await findSourceByType(productType)
      .model.updateOne(
        { _id: productId },
        { $inc: { __v: 1 } },
        { session, timestamps: false },
      )
      .exec();
  }

  //!----- saveRating -----//
  private async saveRating(
    { productId, productType }: ReviewedProductKey,
    session: ClientSession,
  ): Promise<void> {
    const summary = await this.getSummary(productId, session);
    await findSourceByType(productType)
      .model.updateOne(
        { _id: productId },
        { $set: toRatingFields(productType, summary) },
        { session, timestamps: false },
      )
      .exec();
  }
}

export default ReviewRatingService;
