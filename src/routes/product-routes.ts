import { Router } from "express";
import menuController from "../controllers/menu.controller.js";
import productController from "../controllers/product.controller.js";
import reviewController from "../controllers/review.controller.js";
import sizeGuideController from "../controllers/sizeGuide.controller.js";

export const productRouter = Router();

//* Menu
productRouter.get("/menu", menuController.getMenu);

//* Home Page
productRouter.get("/best-sellers", productController.getBestSellers);
productRouter.get("/new-drops", productController.getNewDrops);
productRouter.get("/collections", productController.getCollections);
productRouter.get(
  "/collections/:collabSlug",
  productController.getProductsByCollab,
);

//* Accessories Page
productRouter.get("/accessories", productController.getAccessories);

//* Clothes Page
productRouter.get("/clothes", productController.getClothes);

//* Size guide Page
productRouter.get("/size-guides", sizeGuideController.getSizeGuides);

//* Product Page
productRouter.get("/search", productController.searchProducts);
productRouter.get("/:id", productController.getProductById);
productRouter.get("/:id/related", productController.getRelatedProducts);
productRouter.get("/:id/reviews", reviewController.getProductReviews);
productRouter.get("/:id/size-guide", sizeGuideController.getProductSizeGuide);
export default productRouter;
