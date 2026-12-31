import { Request, Response } from "express";
import Errors, { HttpCode } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import { Product } from "../libs/types/product.js";
import ProductService from "../models/Product.service.js";
import ProductSaveService from "../models/ProductSave.service.js";

const productSaveService = new ProductSaveService();
const productService = new ProductService();

//* Texts of the product page per :type. menu: the key in menu.ejs
const PAGE_NAMES = new Map([
  ["cloth", { single: "Cloth", list: "Clothes", menu: "clothes" }],
  ["accessory", { single: "Accessory", list: "Accessories", menu: "accessories" }],
]);

//!----- saveFromRequest -----//
//* Runs after uploadProductPhotos. Without :id in the URL a new product is created
const saveFromRequest = (req: Request): Promise<Product> => {
  const { type, id } = req.params as { type: string; id?: string };
  const files = (req.files ?? []) as Express.Multer.File[];
  return productSaveService.saveProduct(
    type,
    req.body?.product,
    files.map((file) => file.buffer),
    id,
  );
};

//!----- getListUrl -----//
const getListUrl = (type: string): string =>
  PAGE_NAMES.has(type) ? `/admin/${type}/all` : "/admin";

const productSaveController: T = {
  //* ------- SSR --------

  //!----- getProductPage -----//
  //* Without :id the form is empty. An unknown type or id goes back to the list
  getProductPage: async (req: Request, res: Response) => {
    const { type, id } = req.params as { type: string; id?: string };
    try {
      console.log("getProductPage");
      const [page, collabs] = await Promise.all([
        productSaveService.getPage(type, id),
        productService.getAllCollabs(),
      ]);
      res.render("product", {
        page,
        collabs,
        names: PAGE_NAMES.get(type),
        listUrl: getListUrl(type),
      });
    } catch (err) {
      console.log("ERROR: getProductPage", err);
      res.redirect(getListUrl(type));
    }
  },

  //* ------- AJAX --------

  //!----- createProduct -----//
  createProduct: async (req: Request, res: Response) => {
    try {
      console.log("createProduct");
      const result = await saveFromRequest(req);
      res.status(HttpCode.CREATED).json({ data: result });
    } catch (err) {
      console.log("ERROR: createProduct", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- updateProduct -----//
  updateProduct: async (req: Request, res: Response) => {
    try {
      console.log("updateProduct");
      const result = await saveFromRequest(req);
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("ERROR: updateProduct", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
};

export default productSaveController;
