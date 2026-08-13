import { Router, Request, Response } from "express";
import adminController from "../controllers/admin.controller.js";

const adminRouter = Router();

adminRouter.get("/", adminController.goHome);
adminRouter.get("/signup", adminController.getSignup);
adminRouter.get("/login", adminController.getLogin);

adminRouter.post("/signup", adminController.processSignup);
adminRouter.post("/login", adminController.processLogin);

export default adminRouter;
