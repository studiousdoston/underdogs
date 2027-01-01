import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { shapeIntoMongooseObjectId } from "../libs/config.js";
import { Member } from "../libs/types/member.js";
import { News, NewsPage, SeenDates } from "../libs/types/news.js";
import { toChoice } from "../libs/utils/inputChecks.js";
import MemberModel from "../schema/Member.model.js";
import MessageModel from "../schema/Message.model.js";
import OrderModel from "../schema/Order.model.js";
import ReviewModel from "../schema/Review.model.js";

type MemberId = Member["_id"];

//* All that is needed from the three models
interface Findable {
  exists(filter: Record<string, unknown>): { exec(): Promise<unknown> };
}

interface PageNews {
  seenField: keyof SeenDates; // on the member: when the customer last saw the page
  model: Findable;
  dateField: string; // when the shop did something
}

//* Everything about a page is here, also which pages can be sent.
//* reviews: replies to hidden reviews too, the customer still sees them in My reviews
const PAGES: Record<NewsPage, PageNews> = {
  reviews: {
    seenField: "memberReviewsSeenAt",
    model: ReviewModel,
    dateField: "reviewReply.repliedAt",
  },
  orders: {
    seenField: "memberOrdersSeenAt",
    model: OrderModel,
    dateField: "orderStatusChangedAt",
  },
  messages: {
    seenField: "memberMessagesSeenAt",
    model: MessageModel,
    dateField: "messageReply.repliedAt",
  },
};
const PAGE_NAMES = Object.keys(PAGES) as NewsPage[];

//* The dates are select: false, so they are only loaded here
const SEEN_DATES = {
  _id: 0,
  ...Object.fromEntries(PAGE_NAMES.map((page) => [PAGES[page].seenField, 1])),
};

//* The red dots of the storefront. Runs on every page load: only exists(), each with its own index
class NewsService {
  private readonly memberModel: typeof MemberModel;

  constructor() {
    this.memberModel = MemberModel;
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
        { $max: { [PAGES[page].seenField]: new Date() } },
        { returnDocument: "after", timestamps: false, projection: SEEN_DATES },
      )
      .lean<SeenDates>()
      .exec();
    return this.findNews(memberId, this.assertFound(seen));
  }

  //*     HELPERS     *//
  //!----- toPage -----//
  private toPage(value: unknown): NewsPage {
    return toChoice(value, PAGE_NAMES, "page") as NewsPage;
  }

  //!----- findNews -----//
  private async findNews(memberId: MemberId, seen: SeenDates): Promise<News> {
    const news = await Promise.all(
      PAGE_NAMES.map(async (page) => [
        page,
        await this.hasNews(memberId, page, seen),
      ]),
    );
    return Object.fromEntries(news);
  }

  //!----- hasNews -----//
  private async hasNews(
    memberId: MemberId,
    page: NewsPage,
    seen: SeenDates,
  ): Promise<boolean> {
    const { model, dateField, seenField } = PAGES[page];
    const found = await model
      .exists({ memberId, [dateField]: this.isAfter(seen[seenField]) })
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
