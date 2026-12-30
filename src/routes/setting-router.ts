import { Router } from "express";
import settingController from "../controllers/setting.controller.js";

const settingRouter = Router();

//* STOREFRONT (public, read-only)
settingRouter.get("/countries", settingController.getCountries);
settingRouter.get("/shipping", settingController.getShipping);

export default settingRouter;
