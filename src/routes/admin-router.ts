import { Router } from "express";
import adminController from "../controllers/admin.controller.js";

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

adminRouter.post(
  "/user/edit",
  adminController.verifyAdmin,
  adminController.updateChosenUser,
);

//* CLOTHES

//* ACCESSORIES

//* COLLABS

export default adminRouter;
