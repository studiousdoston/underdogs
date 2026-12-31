import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { shapeIntoMongooseObjectId } from "../libs/config.js";
import { Member } from "../libs/types/member.js";
import { News, NewsPage, SeenDates } from "../libs/types/news.js";
import { toChoice } from "../libs/utils/inputChecks.js";
import MemberModel from "../schema/Member.model.js";
import OrderModel from "../schema/Order.model.js";
import ReviewModel from "../schema/Review.model.js";

type MemberId = Member["_id"];

//* Page -> the date on the member. Its keys are the pages that can be sent
const SEEN_FIELDS: Record<NewsPage, keyof SeenDates> = {
  reviews: "memberReviewsSeenAt",
  orders: "memberOrdersSeenAt",
};

//* Both dates are select: false, so they are only loaded here
const SEEN_DATES = { _id: 0, memberReviewsSeenAt: 1, memberOrdersSeenAt: 1 };

//* The red dots of the storefront. Runs on every page load: only exists(), each with its own index
class NewsService {
  private readonly memberModel: typeof MemberModel;
  private readonly orderModel: typeof OrderModel;
  private readonly reviewModel: typeof ReviewModel;

  constructor() {
    this.memberModel = MemberModel;
    this.orderModel = OrderModel;
    this.reviewModel = ReviewModel;
  }

  //!----- getNews -----//
  public async getNews(id: string): Promise<News> {
    const memberId = shapeIntoMongooseObjectId(id);
    const seen = await this.memberModel
      .findById(memberId, SEEN_DATES)
      .lean<SeenDates>()
      .exec();
    return this.findNews(memberId, this.assertFound(seen));
  }

  //!----- markSeen -----//
  //* $max: an older time never replaces a newer one. updatedAt stays as it is
  public async markSeen(id: string, rawPage: unknown): Promise<News> {
    const page = this.toPage(rawPage);
    const memberId = shapeIntoMongooseObjectId(id);
    const seen = await this.memberModel
      .findByIdAndUpdate(
        memberId,
        { $max: { [SEEN_FIELDS[page]]: new Date() } },
        { returnDocument: "after", timestamps: false, projection: SEEN_DATES },
      )
      .lean<SeenDates>()
      .exec();
    return this.findNews(memberId, this.assertFound(seen));
  }

  //*     HELPERS     *//
  //!----- toPage -----//
  private toPage(value: unknown): NewsPage {
    return toChoice(value, Object.keys(SEEN_FIELDS), "page") as NewsPage;
  }

  //!----- findNews -----//
  private async findNews(memberId: MemberId, seen: SeenDates): Promise<News> {
    const [reviews, orders] = await Promise.all([
      this.hasNewReply(memberId, seen.memberReviewsSeenAt),
      this.hasNewOrderStatus(memberId, seen.memberOrdersSeenAt),
    ]);
    return { reviews, orders };
  }

  //!----- hasNewReply -----//
  //* Replies to hidden reviews too: the customer still sees them in My reviews
  private async hasNewReply(memberId: MemberId, seenAt?: Date): Promise<boolean> {
    const found = await this.reviewModel
      .exists({ memberId, "reviewReply.repliedAt": this.isAfter(seenAt) })
      .exec();
    return found !== null;
  }

  //!----- hasNewOrderStatus -----//
  private async hasNewOrderStatus(
    memberId: MemberId,
    seenAt?: Date,
  ): Promise<boolean> {
    const found = await this.orderModel
      .exists({ memberId, orderStatusChangedAt: this.isAfter(seenAt) })
      .exec();
    return found !== null;
  }

  //!----- isAfter -----//
  //* Never seen: every date counts. A missing date never matches, so old orders are no news
  private isAfter(seenAt: Date = new Date(0)): { $gt: Date } {
    return { $gt: seenAt };
  }

  //!----- assertFound -----//
  //* Missing only when another request deleted the account a moment ago
  private assertFound(seen: SeenDates | null): SeenDates {
    if (!seen)
      throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
    return seen;
  }
}

export default NewsService;
