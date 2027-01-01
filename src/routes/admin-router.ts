import { Router } from "express";
import adminController from "../controllers/admin.controller.js";
import adminCollabController from "../controllers/adminCollab.controller.js";
import adminHomeController from "../controllers/adminHome.controller.js";
import adminMessageController from "../controllers/adminMessage.controller.js";
import adminOrderController from "../controllers/adminOrder.controller.js";
import adminProductController from "../controllers/adminProduct.controller.js";
import adminReviewController from "../controllers/adminReview.controller.js";
import productSaveController from "../controllers/productSave.controller.js";
import settingController from "../controllers/setting.controller.js";
import sizeGuideController from "../controllers/sizeGuide.controller.js";
import { uploadProductPhotos } from "../libs/utils/uploader.js";

const adminRouter = Router();

//* For every route that shows a page: the login, then the number of new messages for the menu
const showPage = [
  adminController.verifyAdmin,
  adminMessageController.loadNewMessages,
];

//*    ADMIN
adminRouter.get(
  "/",
  adminMessageController.loadNewMessages,
  adminHomeController.goHome,
);
adminRouter.get("/signup", adminController.getSignup);
adminRouter.get("/login", adminController.getLogin);

adminRouter.post("/signup", adminController.processSignup);
adminRouter.post("/login", adminController.processLogin);

adminRouter.get("/logout", adminController.logout);

//* HOME (the chart and the bars load one by one)
adminRouter.get(
  "/home/sales",
  adminController.verifyAdmin,
  adminHomeController.getSales,
);

adminRouter.get(
  "/home/products",
  adminController.verifyAdmin,
  adminHomeController.getSoldProducts,
);

//*   USERS
adminRouter.get(
  "/user/all",
  showPage,
  adminController.getUsers,
);

adminRouter.get(
  "/user/:id",
  showPage,
  adminController.getCustomerPage,
);

adminRouter.post(
  "/user/edit",
  adminController.verifyAdmin,
  adminController.updateChosenUser,
);

//* PRODUCTS (both types, :type is cloth or accessory)
//* /new is registered before /:id, so "new" isn't read as a product id
adminRouter.get(
  "/product/:type/new",
  showPage,
  productSaveController.getProductPage,
);

adminRouter.get(
  "/product/:type/:id",
  showPage,
  productSaveController.getProductPage,
);

adminRouter.post(
  "/product/:type",
  adminController.verifyAdmin,
  uploadProductPhotos,
  productSaveController.createProduct,
);

adminRouter.post(
  "/product/:type/:id",
  adminController.verifyAdmin,
  uploadProductPhotos,
  productSaveController.updateProduct,
);

//* SIZE GUIDES (the tables of the categories)
adminRouter.get(
  "/size-guide",
  showPage,
  sizeGuideController.getSizeGuidePage,
);

adminRouter.post(
  "/size-guide",
  adminController.verifyAdmin,
  sizeGuideController.createSizeGuide,
);

adminRouter.post(
  "/size-guide/:id",
  adminController.verifyAdmin,
  sizeGuideController.updateSizeGuide,
);

adminRouter.post(
  "/size-guide/:id/delete",
  adminController.verifyAdmin,
  sizeGuideController.deleteSizeGuide,
);

//* COLLABS
adminRouter.get(
  "/collab/all",
  showPage,
  adminCollabController.getCollabList,
);

adminRouter.post(
  "/collab/create",
  adminController.verifyAdmin,
  adminCollabController.createCollab,
);

adminRouter.post(
  "/collab/:id",
  adminController.verifyAdmin,
  adminCollabController.updateCollabStatus,
);

//* ORDERS
adminRouter.get(
  "/order/all",
  showPage,
  adminOrderController.getAllOrders,
);

adminRouter.post(
  "/order/:id",
  adminController.verifyAdmin,
  adminOrderController.updateChosenOrder,
);

//* REVIEWS
adminRouter.get(
  "/review/all",
  showPage,
  adminReviewController.getReviewList,
);

adminRouter.post(
  "/review/:id/reply",
  adminController.verifyAdmin,
  adminReviewController.saveReply,
);

adminRouter.post(
  "/review/:id/reply/delete",
  adminController.verifyAdmin,
  adminReviewController.deleteReply,
);

adminRouter.post(
  "/review/:id/hidden",
  adminController.verifyAdmin,
  adminReviewController.setHidden,
);

//* MESSAGES
adminRouter.get(
  "/message/all",
  showPage,
  adminMessageController.getMessageList,
);

adminRouter.post(
  "/message/:id/reply",
  adminController.verifyAdmin,
  adminMessageController.saveReply,
);

adminRouter.post(
  "/message/:id/reply/delete",
  adminController.verifyAdmin,
  adminMessageController.deleteReply,
);

adminRouter.post(
  "/message/:id/answered",
  adminController.verifyAdmin,
  adminMessageController.setAnswered,
);

adminRouter.post(
  "/message/:id/delete",
  adminController.verifyAdmin,
  adminMessageController.deleteMessage,
);

//* SETTINGS
adminRouter.get(
  "/settings",
  showPage,
  settingController.getSettingsPage,
);

adminRouter.post(
  "/settings",
  adminController.verifyAdmin,
  settingController.updateSettings,
);

//* PRODUCT LISTS (/cloth/all and /accessory/all)
//* Last, so the other lists like /order/all are found first
adminRouter.get(
  "/:type/all",
  showPage,
  adminProductController.getProductList,
);

export default adminRouter;
