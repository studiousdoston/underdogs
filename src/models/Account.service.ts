import bcrypt from "bcryptjs";
import mongoose, { ClientSession } from "mongoose";
import { MemberType } from "../libs/enums/member.enum.js";
import { OrderStatus } from "../libs/enums/order.enum.js";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { shapeIntoMongooseObjectId } from "../libs/config.js";
import { Member } from "../libs/types/member.js";
import { deletePhotoFile } from "../libs/utils/memberPhoto.js";
import { isFilledText } from "../libs/utils/memberRules.js";
import LikeModel from "../schema/Likes.model.js";
import MemberModel from "../schema/Member.model.js";
import OrderModel from "../schema/Order.model.js";
import OrderItemModel from "../schema/OrderItem.model.js";
import ReviewService from "./Review.service.js";

const ONLY_CUSTOMERS = "Admin accounts can't be deleted here.";
const ORDER_BEING_PREPARED =
  "You still have an order being prepared. You can delete your account after it is delivered.";

type MemberId = Member["_id"];

//* Paths of the files to delete after the transaction
interface DeletedPhotos {
  memberImage?: string;
  reviewPhotos: string[];
}

class AccountService {
  private readonly memberModel: typeof MemberModel;
  private readonly orderModel: typeof OrderModel;
  private readonly orderItemModel: typeof OrderItemModel;
  private readonly likeModel: typeof LikeModel;
  private readonly reviewService: ReviewService;

  constructor() {
    this.memberModel = MemberModel;
    this.orderModel = OrderModel;
    this.orderItemModel = OrderItemModel;
    this.likeModel = LikeModel;
    this.reviewService = new ReviewService();
  }

  //!----- deleteAccount -----//
  //* The photo files are deleted only after the transaction succeeded
  public async deleteAccount(id: string, password: unknown): Promise<void> {
    const memberId: MemberId = shapeIntoMongooseObjectId(id);
    const member = await this.findMemberWithPassword(memberId);
    this.assertCustomer(member);
    await this.assertPassword(password, member);

    const { memberImage, reviewPhotos } =
      await this.deleteMemberData(memberId);
    await deletePhotoFile(memberImage);
    await this.reviewService.deletePhotoFiles(reviewPhotos);
  }

  //*     HELPERS     *//
  //!----- deleteMemberData -----//
  //* One transaction; returns the photo paths. Paid, delivered and cancelled orders stay as they are,
  //* reviews stay with stars and text. payOrder and saving a review also write to the member (lockMember),
  //* so one of them at the same moment makes one of the two retry
  private async deleteMemberData(
    memberId: MemberId,
  ): Promise<DeletedPhotos> {
    return mongoose.connection.transaction(async (session) => {
      await this.assertNoOrderBeingPrepared(memberId, session);
      await this.deleteCart(memberId, session);
      await this.likeModel.deleteMany({ memberId }, { session }).exec();
      const reviewPhotos = await this.reviewService.removePersonalData(
        memberId,
        session,
      );
      const memberImage = await this.deleteMember(memberId, session);
      return { memberImage, reviewPhotos };
    });
  }

  //!----- findMemberWithPassword -----//
  private async findMemberWithPassword(memberId: MemberId): Promise<Member> {
    const member = await this.memberModel
      .findById(memberId, { memberType: 1, memberPassword: 1 })
      .lean<Member>()
      .exec();
    return this.assertFound(member);
  }

  //!----- assertCustomer -----//
  private assertCustomer(member: Member): void {
    if (member.memberType !== MemberType.USER)
      throw new Errors(HttpCode.FORBIDDEN, ONLY_CUSTOMERS);
  }

  //!----- assertPassword -----//
  //* 400 and not 401, because the customer is logged in
  private async assertPassword(
    password: unknown,
    { memberPassword }: Member,
  ): Promise<void> {
    const isMatch =
      isFilledText(password) &&
      (await bcrypt.compare(password, memberPassword ?? ""));
    if (!isMatch)
      throw new Errors(HttpCode.BAD_REQUEST, Message.WRONG_PASSWORD);
  }

  //!----- assertNoOrderBeingPrepared -----//
  private async assertNoOrderBeingPrepared(
    memberId: MemberId,
    session: ClientSession,
  ): Promise<void> {
    const paidOrder = await this.orderModel
      .exists({ memberId, orderStatus: OrderStatus.PAID })
      .session(session)
      .exec();
    if (paidOrder) throw new Errors(HttpCode.BAD_REQUEST, ORDER_BEING_PREPARED);
  }

  //!----- deleteCart -----//
  //* Only IN_CART orders and their items
  private async deleteCart(
    memberId: MemberId,
    session: ClientSession,
  ): Promise<void> {
    const carts = await this.orderModel
      .find({ memberId, orderStatus: OrderStatus.IN_CART })
      .select("_id")
      .session(session)
      .lean()
      .exec();
    const orderIds = carts.map((cart) => cart._id);

    await this.orderItemModel
      .deleteMany({ orderId: { $in: orderIds } }, { session })
      .exec();
    await this.orderModel
      .deleteMany({ _id: { $in: orderIds } }, { session })
      .exec();
  }

  //!----- deleteMember -----//
  //* Returns the photo path from the deleted document, so a parallel upload can't leave a file behind
  private async deleteMember(
    memberId: MemberId,
    session: ClientSession,
  ): Promise<string | undefined> {
    const member = await this.memberModel
      .findOneAndDelete({ _id: memberId }, { session })
      .lean<Member>()
      .exec();
    return this.assertFound(member).memberImage;
  }

  //!----- assertFound -----//
  //* Missing only when another request deleted the account a moment ago
  private assertFound(member: Member | null): Member {
    if (!member)
      throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
    return member;
  }
}

export default AccountService;
