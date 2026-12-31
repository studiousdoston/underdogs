import type { Request, Response } from "express";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import ClothService from "../models/Product.service.js";
import { SessionRequest } from "../libs/types/member.js";
import ProductService from "../models/Product.service.js";
import { CollabInput } from "../libs/types/collab.js";
import { AccessoryCategory } from "../libs/enums/accessory.enum.js";
import { ClothCategory } from "../libs/enums/cloth.enum.js";
import { toCollabSlug } from "../libs/utils/collabSlug.js";

const productService = new ProductService();

const productController: T = {
  //* ------- SSR --------

  //* COLLABS
  //!----- getAllCollabs -----//
  getAllCollabs: async (req: Request, res: Response) => {
    try {
      console.log("getAllCollabs");
      const data = await productService.getAllCollabs();
      res.render("collabs", { collabs: data });
    } catch (err) {
      console.log("ERROR: getAllCollabs", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- createNewCollab -----//
  createNewCollab: async (req: SessionRequest, res: Response) => {
    try {
      console.log("createNewCollab");
      console.log("BODY:", req.body);

      const collabName = req.body.collabName;
      // Auto-generate slug if not provided by form
      const collabSlug = req.body.collabSlug || toCollabSlug(collabName);

      const data: CollabInput = {
        collabName,
        collabSlug,
        collabDesc: req.body.collabDesc,
        isActive: req.body.isActive === "true" || req.body.isActive === true,
      };

      await productService.createNewCollab(data);
      res.send(
        `<script> alert("Successfully created collab!"); window.location.replace('/admin/collab/all') </script>`,
      );
    } catch (err) {
      console.log("ERROR: createNewCollab", err);
      const message =
        err instanceof Errors ? err.message : Message.SOMETHING_WENT_WRONG;
      res.send(
        `<script> alert("${message}"); window.location.replace('/admin/collab/all') </script>`,
      );
    }
  },

  //!----- updateChosenCollab -----//
  updateChosenCollab: async (req: Request, res: Response) => {
    try {
      console.log("updateChosenCollab");
      const id = req.params.id as string;
      const result = await productService.updateChosenCollab(id, req.body);
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("ERROR: updateChosenCollab", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //* ------- SPA --------

  //* Home Page
  //!----- getBestSellers -----//
  getBestSellers: async (req: Request, res: Response) => {
    try {
      const limit = Number(req.query.limit) || 8;
      const result = await productService.getBestSellers(limit);
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, getBestSellers: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- getNewDrops -----//
  getNewDrops: async (req: Request, res: Response) => {
    try {
      const limit = Number(req.query.limit) || 8;
      const result = await productService.getNewDrops(limit);
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, getNewDrops: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- getCollections -----//
  getCollections: async (req: Request, res: Response) => {
    try {
      const limit = Number(req.query.limit) || 8;
      const result = await productService.getCollections(limit);
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, getCollections: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- getProductsByCollab -----//
  getProductsByCollab: async (req: Request, res: Response) => {
    try {
      const collabSlug = Array.isArray(req.params.collabSlug)
        ? req.params.collabSlug[0]
        : req.params.collabSlug;
      const result = await productService.getProductsByCollab(collabSlug);
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, getProductsByCollab: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //* SEARCH MECHANISM
  //!----- searchProducts -----//
  searchProducts: async (req: Request, res: Response) => {
    try {
      const query = (req.query.q as string) ?? "";
      const limit = Number(req.query.limit) || 6;

      if (!query.trim()) {
        res.status(HttpCode.OK).json({ data: [] });
        return;
      }

      const result = await productService.searchProducts(query, limit);
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, searchProducts: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //* Accessories Page

  //!----- getAccessories -----//
  getAccessories: async (req: Request, res: Response) => {
    try {
      const { sort, category, page, limit } = req.query;
      const result = await productService.getAccessories({
        sort: sort as
          | "price_asc"
          | "price_desc"
          | "newest"
          | "popular"
          | undefined,
        category: category as AccessoryCategory | undefined,
        page: Number(page) || 1,
        limit: Number(limit) || 8,
      });
      res.status(HttpCode.OK).json(result);
    } catch (err) {
      console.log("Error, getAccessories: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //* Clothes Page
  //!----- getClothes -----//
  getClothes: async (req: Request, res: Response) => {
    try {
      const { sort, category, page, limit } = req.query;
      const result = await productService.getClothes({
        sort: sort as
          | "price_asc"
          | "price_desc"
          | "newest"
          | "popular"
          | undefined,
        category: category as ClothCategory | undefined,
        page: Number(page) || 1,
        limit: Number(limit) || 8,
      });
      res.status(HttpCode.OK).json(result);
    } catch (err) {
      console.log("Error, getClothes: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //* Product Page

  //!----- getProductById -----//
  getProductById: async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const result = await productService.getProductById(id as string);
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, getProductById: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- getRelatedProducts -----//
  getRelatedProducts: async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const limit = Number(req.query.limit) || 4;

      const product = await productService.getProductById(id as string);
      const result = await productService.getRelatedProducts(product, limit);

      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, getRelatedProducts: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
};

export default productController;
