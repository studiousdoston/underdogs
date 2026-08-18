import { Router } from "express";
import productController from "../controllers/product.controller.js";

export const productRouter = Router();

productRouter.get("/best-sellers", productController.getBestSellers);
productRouter.get("/new-drops", productController.getNewDrops);
productRouter.get("/collections", productController.getCollections);
productRouter.get(
  "/collections/:collabId",
  productController.getProductsByCollab,
);

export default productRouter;
