import { Request, Response } from "express";
import Errors, { HttpCode } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import { Product } from "../libs/types/product.js";
import ProductSaveService from "../models/ProductSave.service.js";

const productSaveService = new ProductSaveService();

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

const productSaveController: T = {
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
