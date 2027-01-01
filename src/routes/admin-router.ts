import { Router } from "express";
import adminController from "../controllers/admin.controller.js";
import adminCollabController from "../controllers/adminCollab.controller.js";
import adminHomeController from "../controllers/adminHome.controller.js";
import adminOrderController from "../controllers/adminOrder.controller.js";
import adminProductController from "../controllers/adminProduct.controller.js";
import adminReviewController from "../controllers/adminReview.controller.js";
import productSaveController from "../controllers/productSave.controller.js";
import settingController from "../controllers/setting.controller.js";
import sizeGuideController from "../controllers/sizeGuide.controller.js";
import { uploadProductPhotos } from "../libs/utils/uploader.js";

const adminRouter = Router();

//*    ADMIN
adminRouter.get("/", adminHomeController.goHome);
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
  adminController.verifyAdmin,
  adminController.getUsers,
);

adminRouter.get(
  "/user/:id",
  adminController.verifyAdmin,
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
  adminController.verifyAdmin,
  productSaveController.getProductPage,
);

adminRouter.get(
  "/product/:type/:id",
  adminController.verifyAdmin,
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
  adminController.verifyAdmin,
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
  adminController.verifyAdmin,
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
  adminController.verifyAdmin,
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
  adminController.verifyAdmin,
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

//* SETTINGS
adminRouter.get(
  "/settings",
  adminController.verifyAdmin,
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
  adminController.verifyAdmin,
  adminProductController.getProductList,
);

export default adminRouter;
