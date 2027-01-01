import { Router } from "express";
import memberController from "../controllers/member.controller.js";
import orderController from "../controllers/order.controller.js";
import addressController from "../controllers/address.controller.js";
import likeController from "../controllers/like.controller.js";
import messageController from "../controllers/message.controller.js";
import newsController from "../controllers/news.controller.js";
import profileController from "../controllers/profile.controller.js";
import reviewController from "../controllers/review.controller.js";
import { limitMessages } from "../libs/utils/messageLimit.js";
import {
  uploadMemberPhoto,
  uploadReviewPhotos,
} from "../libs/utils/uploader.js";

const memberRouter = Router();

//* MEMBER
memberRouter.post("/signup", memberController.signup);
memberRouter.post("/login", memberController.login);
memberRouter.get("/me", memberController.verifyMember, memberController.getMe);
memberRouter.post(
  "/logout",
  memberController.verifyMember,
  memberController.logout,
);

//* PROFILE (verifyMember runs before the uploader, so nobody can upload without a login)
memberRouter.patch(
  "/profile",
  memberController.verifyMember,
  profileController.updateProfile,
);
memberRouter.put(
  "/profile/photo",
  memberController.verifyMember,
  uploadMemberPhoto,
  profileController.updatePhoto,
);
memberRouter.delete(
  "/profile/photo",
  memberController.verifyMember,
  profileController.deletePhoto,
);

memberRouter.patch(
  "/password",
  memberController.verifyMember,
  memberController.changePassword,
);

//* ACCOUNT (registered before DELETE /:id, so "account" isn't read as an order id)
memberRouter.delete(
  "/account",
  memberController.verifyMember,
  memberController.deleteAccount,
);

//* ADDRESS (registered before GET /:id, so "addresses" isn't read as an order id)
memberRouter.get(
  "/addresses",
  memberController.verifyMember,
  addressController.getAddresses,
);
memberRouter.post(
  "/addresses",
  memberController.verifyMember,
  addressController.addAddress,
);
memberRouter.patch(
  "/addresses/:addressId",
  memberController.verifyMember,
  addressController.updateAddress,
);
memberRouter.delete(
  "/addresses/:addressId",
  memberController.verifyMember,
  addressController.deleteAddress,
);
memberRouter.patch(
  "/addresses/:addressId/default",
  memberController.verifyMember,
  addressController.setDefaultAddress,
);

//* LIKE (registered before GET /:id, so "likes" isn't read as an order id)
memberRouter.get(
  "/likes/ids",
  memberController.verifyMember,
  likeController.getLikedIds,
);
memberRouter.get(
  "/likes",
  memberController.verifyMember,
  likeController.getLikedProducts,
);
memberRouter.put(
  "/likes/:productId",
  memberController.verifyMember,
  likeController.likeProduct,
);
memberRouter.delete(
  "/likes/:productId",
  memberController.verifyMember,
  likeController.unlikeProduct,
);

//* REVIEW (registered before GET /:id, so "reviews" isn't read as an order id)
memberRouter.get(
  "/reviews",
  memberController.verifyMember,
  reviewController.getMyReviews,
);
memberRouter.post(
  "/reviews",
  memberController.verifyMember,
  uploadReviewPhotos,
  reviewController.createReview,
);
memberRouter.put(
  "/reviews/:id",
  memberController.verifyMember,
  uploadReviewPhotos,
  reviewController.updateReview,
);
memberRouter.delete(
  "/reviews/:id",
  memberController.verifyMember,
  reviewController.deleteReview,
);

//* MESSAGE (registered before GET /:id, so "messages" isn't read as an order id). Guests can write too
memberRouter.get(
  "/messages",
  memberController.verifyMember,
  messageController.getMyMessages,
);
memberRouter.post(
  "/messages",
  memberController.verifyMemberIfLoggedIn,
  limitMessages,
  messageController.createMessage,
);

//* NEWS (registered before GET /:id, so "news" isn't read as an order id)
memberRouter.get(
  "/news",
  memberController.verifyMember,
  newsController.getNews,
);
memberRouter.post(
  "/news/seen",
  memberController.verifyMember,
  newsController.markSeen,
);

//* ORDER
memberRouter.post(
  "/orders",
  memberController.verifyMember,
  orderController.createOrder,
);

memberRouter.post(
  "/orders/bulk",
  memberController.verifyMember,
  orderController.createOrderBulk,
);

//* Registered before GET /:id, so "orders" isn't read as an order id
memberRouter.get(
  "/orders",
  memberController.verifyMember,
  orderController.getOrderHistory,
);

memberRouter.get(
  "/mine",
  memberController.verifyMember,
  orderController.getMyOrders,
);
memberRouter.get(
  "/:id",
  memberController.verifyMember,
  orderController.getOrderById,
);

memberRouter.patch(
  "/:id/pay",
  memberController.verifyMember,
  orderController.payOrder,
);
memberRouter.patch(
  "/:id/cancel",
  memberController.verifyMember,
  orderController.cancelOrder,
);
memberRouter.delete(
  "/:id",
  memberController.verifyMember,
  orderController.deleteOrder,
);

export default memberRouter;
