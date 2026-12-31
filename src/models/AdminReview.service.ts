import mongoose, { ClientSession, PipelineStage, UpdateQuery } from "mongoose";
import { ProductType } from "../libs/enums/like.enum.js";
import Errors, { HttpCode } from "../libs/Errors.js";
import {
  AdminReview,
  AdminReviewPage,
  Review,
  ReviewListQuery,
  ReviewState,
} from "../libs/types/review.js";
import { badRequest } from "../libs/utils/inputChecks.js";
import { isObjectIdText } from "../libs/utils/objectId.js";
import { DEFAULT_PAGE_SIZE, findPage } from "../libs/utils/pagination.js";
import { findSourceByType } from "../libs/utils/productSources.js";
import { toReplyText } from "../libs/utils/reviewInput.js";
import { toFilterConditions } from "../libs/utils/reviewList.js";
import { containsText } from "../libs/utils/searchText.js";
import MemberModel from "../schema/Member.model.js";
import ReviewModel from "../schema/Review.model.js";
import ReviewRatingService from "./ReviewRating.service.js";

type Filter = Record<string, unknown>;

const REVIEW_GONE =
  "This review doesn't exist any more. The customer may have deleted it.";
const WRONG_HIDDEN = "Please choose if the review is hidden or visible.";

//* The reviews for the admin, who can only answer, hide and show them. The review itself is never changed,
//* so updatedAt stays the time of the customer's last change
class AdminReviewService {
  private readonly reviewModel: typeof ReviewModel;
  private readonly memberModel: typeof MemberModel;
  private readonly ratingService: ReviewRatingService;

  constructor() {
    this.reviewModel = ReviewModel;
    this.memberModel = MemberModel;
    this.ratingService = new ReviewRatingService();
  }

  //!----- getReviews -----//
  //* One page of the list, newest first, hidden ones too. A page past the end gives the last page
  public async getReviews(query: ReviewListQuery): Promise<AdminReviewPage> {
    const filter = await this.toFilter(query);
    const total = await this.reviewModel.countDocuments(filter).exec();
    const { page, totalPages } = findPage(total, query.page);

    const rows = await this.reviewModel
      .aggregate<AdminReview>([
        { $match: filter },
        { $sort: { createdAt: -1, _id: -1 } },
        { $skip: (page - 1) * DEFAULT_PAGE_SIZE },
        { $limit: DEFAULT_PAGE_SIZE },
        ...this.nameStages(),
      ])
      .exec();
    return { rows, total, page, totalPages };
  }

  //!----- saveReply -----//
  //* A new reply or a changed one. The same text again is no change, so repliedAt stays
  public async saveReply(id: unknown, rawText: unknown): Promise<ReviewState> {
    const text = toReplyText(rawText);
    const review = await this.findReview(id);
    if (review.reviewReply?.text === text) return review;

    return this.updateReview(review._id, {
      $set: { reviewReply: { text, repliedAt: new Date() } },
    });
  }

  //!----- deleteReply -----//
  public async deleteReply(id: unknown): Promise<ReviewState> {
    const { _id } = await this.findReview(id);
    return this.updateReview(_id, { $unset: { reviewReply: "" } });
  }

  //!----- setHidden -----//
  //* Counts the stars of the product again. Nothing is written if the review already is like this
  public async setHidden(id: unknown, isHidden: unknown): Promise<ReviewState> {
    if (typeof isHidden !== "boolean") throw badRequest(WRONG_HIDDEN);

    return mongoose.connection.transaction(async (session) => {
      const review = await this.findReview(id, session);
      if (review.isHidden === isHidden) return review;

      return this.ratingService.changeReviews(review, session, () =>
        this.updateReview(review._id, { $set: { isHidden } }, session),
      );
    });
  }

  //*     HELPERS     *//
  //!----- toFilter -----//
  private async toFilter(query: ReviewListQuery): Promise<Filter> {
    const conditions = toFilterConditions(query);
    if (!query.search) return conditions;

    const [productIds, memberIds] = await Promise.all([
      this.findProductIds(query.search),
      this.findMemberIds(query.search),
    ]);
    return {
      ...conditions,
      $or: [
        { productId: { $in: productIds } },
        { memberId: { $in: memberIds } },
      ],
    };
  }

  //!----- findProductIds -----//
  //* Products of both types, in any status
  private async findProductIds(search: string): Promise<unknown[]> {
    const lists = await Promise.all(
      Object.values(ProductType).map((type) => {
        const { model, prefix } = findSourceByType(type);
        return model
          .distinct("_id", { [`${prefix}Name`]: containsText(search) })
          .exec();
      }),
    );
    return lists.flat();
  }

  //!----- findMemberIds -----//
  private async findMemberIds(search: string): Promise<unknown[]> {
    return this.memberModel
      .distinct("_id", { memberNick: containsText(search) })
      .exec();
  }

  //!----- nameStages -----//
  //* Adds memberNick and productName. Without a member or a product the field is missing
  private nameStages(): PipelineStage[] {
    const cloth = findSourceByType(ProductType.CLOTH).model;
    const accessory = findSourceByType(ProductType.ACCESSORY).model;
    return [
      this.lookupName(this.memberModel, "memberId", "memberNick"),
      this.lookupName(cloth, "productId", "clothName"),
      this.lookupName(accessory, "productId", "accessoryName"),
      {
        $addFields: {
          memberNick: { $first: "$memberNick.memberNick" },
          productName: {
            $ifNull: [
              { $first: "$clothName.clothName" },
              { $first: "$accessoryName.accessoryName" },
            ],
          },
        },
      },
      { $project: { clothName: 0, accessoryName: 0, updatedAt: 0, __v: 0 } },
    ];
  }

  //!----- lookupName -----//
  //* Only the name leaves the other collection
  private lookupName(
    { collection }: Pick<mongoose.Model<any>, "collection">,
    localField: string,
    nameField: string,
  ): PipelineStage.Lookup {
    return {
      $lookup: {
        from: collection.name,
        localField,
        foreignField: "_id",
        pipeline: [{ $project: { [nameField]: 1 } }],
        as: nameField,
      },
    };
  }

  //!----- findReview -----//
  private async findReview(
    id: unknown,
    session?: ClientSession,
  ): Promise<Review> {
    if (!isObjectIdText(id)) throw this.reviewGone();
    const review = await this.reviewModel
      .findById(id)
      .session(session ?? null)
      .lean<Review>()
      .exec();
    if (!review) throw this.reviewGone();
    return review;
  }

  //!----- updateReview -----//
  //* The customer may have deleted the review since it was read
  private async updateReview(
    _id: Review["_id"],
    change: UpdateQuery<Review>,
    session?: ClientSession,
  ): Promise<ReviewState> {
    const review = await this.reviewModel
      .findByIdAndUpdate(_id, change, {
        returnDocument: "after",
        runValidators: true,
        timestamps: false,
        session,
      })
      .lean<Review>()
      .exec();
    if (!review) throw this.reviewGone();
    return review;
  }

  //!----- reviewGone -----//
  private reviewGone(): Errors {
    return new Errors(HttpCode.NOT_FOUND, REVIEW_GONE);
  }
}

export default AdminReviewService;
