import { Router } from "express";
import adminController from "../controllers/admin.controller.js";
import adminOrderController from "../controllers/adminOrder.controller.js";
import productController from "../controllers/product.controller.js";
import productSaveController from "../controllers/productSave.controller.js";
import settingController from "../controllers/setting.controller.js";
import makeUploader, { uploadProductPhotos } from "../libs/utils/uploader.js";

const adminRouter = Router();

//*    ADMIN
adminRouter.get("/", adminController.goHome);
adminRouter.get("/signup", adminController.getSignup);
adminRouter.get("/login", adminController.getLogin);

adminRouter.post("/signup", adminController.processSignup);
adminRouter.post("/login", adminController.processLogin);

adminRouter.get("/logout", adminController.logout);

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

//* CLOTHES
adminRouter.get(
  "/cloth/all",
  adminController.verifyAdmin,
  productController.getAllClothes,
);

adminRouter.post(
  "/cloth/create",
  adminController.verifyAdmin,
  makeUploader("clothes").array("clothImages", 5),
  productController.createNewCloth,
);

adminRouter.post(
  "/cloth/:id",
  adminController.verifyAdmin,
  productController.updateChosenCloth,
);

//* ACCESSORIES
adminRouter.get(
  "/accessory/all",
  adminController.verifyAdmin,
  productController.getAllAccessories,
);

adminRouter.post(
  "/accessory/create",
  adminController.verifyAdmin,
  makeUploader("accessories").array("accessoryImages", 5),
  productController.createNewAccessory,
);

adminRouter.post(
  "/accessory/:id",
  adminController.verifyAdmin,
  productController.updateChosenAccessory,
);

//* PRODUCTS (both types, :type is cloth or accessory)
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

//* COLLABS
adminRouter.get(
  "/collab/all",
  adminController.verifyAdmin,
  productController.getAllCollabs,
);

adminRouter.post(
  "/collab/create",
  adminController.verifyAdmin,
  productController.createNewCollab,
);

adminRouter.post(
  "/collab/:id",
  adminController.verifyAdmin,
  productController.updateChosenCollab,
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

export default adminRouter;
