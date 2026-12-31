import type { Request, Response } from "express";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import ClothService from "../models/Product.service.js";
import { SessionRequest } from "../libs/types/member.js";
import { ClothInput, ClothUpdateInput } from "../libs/types/cloth.js";
import {
  AccessoryInput,
  AccessoryUpdateInput,
} from "../libs/types/accessory.js";
import ProductService from "../models/Product.service.js";
import { CollabInput } from "../libs/types/collab.js";
import { AccessoryCategory } from "../libs/enums/accessory.enum.js";
import { ClothCategory } from "../libs/enums/cloth.enum.js";
import { getDiscountedPrice } from "../libs/utils/price.js";
import { formatColorStock } from "../libs/utils/productFormat.js";
import LikeService from "../models/Like.service.js";
import { ProductType } from "../libs/enums/like.enum.js";
import {
  getLikeCount,
  LikeCounts,
  parseAdminSort,
  sortByLikes,
} from "../libs/utils/adminSort.js";

const productService = new ProductService();
const likeService = new LikeService();

type AdminProductList<P> = {
  products: P[];
  likeCounts: LikeCounts;
  sortedByLikes: boolean;
};

//!----- withLikeCounts -----//
//* Admin tables: the products with their like counts, most liked first only for ?sort=likes
const withLikeCounts = async <P extends { _id: unknown }>(
  loadProducts: () => Promise<P[]>,
  productType: ProductType,
  sort: unknown,
): Promise<AdminProductList<P>> => {
  const [products, likeCounts] = await Promise.all([
    loadProducts(),
    likeService.getLikeCounts(productType),
  ]);
  const sortedByLikes = parseAdminSort(sort) !== undefined;
  return {
    products: sortedByLikes ? sortByLikes(products, likeCounts) : products,
    likeCounts,
    sortedByLikes,
  };
};

//!----- toDiscount -----//
//* Form value -> number; an empty or missing discount becomes 0
const toDiscount = (value: unknown): number =>
  value === undefined || value === "" ? 0 : Number(value);

//!----- toClothUpdateInput -----//
//* Admin may change only status and discount; fields not sent are left out
const toClothUpdateInput = (body: T): ClothUpdateInput => {
  const input: ClothUpdateInput = {};
  if (body.clothStatus !== undefined) input.clothStatus = body.clothStatus;
  if (body.clothDiscount !== undefined)
    input.clothDiscount = Number(body.clothDiscount);
  return input;
};

//!----- toAccessoryUpdateInput -----//
//* Admin may change only status and discount; fields not sent are left out
const toAccessoryUpdateInput = (body: T): AccessoryUpdateInput => {
  const input: AccessoryUpdateInput = {};
  if (body.accessoryStatus !== undefined)
    input.accessoryStatus = body.accessoryStatus;
  if (body.accessoryDiscount !== undefined)
    input.accessoryDiscount = Number(body.accessoryDiscount);
  return input;
};

const productController: T = {
  //* ------- SSR --------

  //* ----CLOTH----
  //!----- getAllClothes -----//
  getAllClothes: async (req: Request, res: Response) => {
    try {
      console.log("getAllProducts");
      const { products, likeCounts, sortedByLikes } = await withLikeCounts(
        () => productService.getAllClothes(),
        ProductType.CLOTH,
        req.query.sort,
      );
      const collabs = await productService.getAllCollabs();
      //* Gets the data came service.getAllProducts.

      res.render("clothes", {
        clothes: products,
        collabs,
        getDiscountedPrice,
        formatColorStock,
        likeCounts,
        sortedByLikes,
        getLikeCount,
      });
      //* Sends the data to EJS so that it can render as needed
    } catch (err) {
      console.log("ERROR: getAllClothes", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
  //!----- createNewCloth -----//
  createNewCloth: async (req: SessionRequest, res: Response) => {
    try {
      console.log("createNewCloth");

      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0)
        throw new Errors(HttpCode.INTERNAL_SERVER_ERROR, Message.CREATE_FAILED);

      const clothImages = files.map((file) => {
        const normalized = file.path.replace(/\\/g, "/");
        const index = normalized.indexOf("/uploads/");
        return index !== -1 ? normalized.slice(index + 1) : normalized;
      });

      const data: ClothInput = {
        collabId: req.body.collabId || undefined,
        clothName: req.body.clothName,
        clothPrice: Number(req.body.clothPrice),
        clothDiscount: toDiscount(req.body.clothDiscount),
        clothCategory: req.body.clothCategory,
        clothDescription: req.body.clothDescription,
        clothVariants:
          typeof req.body.clothVariants === "string"
            ? JSON.parse(req.body.clothVariants)
            : req.body.clothVariants,
        clothImages: clothImages,
      };

      await productService.createNewCloth(data);

      res.send(
        `<script> alert("Successfully created!"); window.location.replace('/admin/cloth/all') </script>`,
      );
    } catch (err) {
      console.log("ERROR: createNewProduct", err);
      const message =
        err instanceof Errors ? err.message : Message.SOMETHING_WENT_WRONG;
      res.send(
        `<script> alert("${message}"); window.location.replace('/admin/cloth/all') </script>`,
      );
    }
  },
  //!----- updateChosenCloth -----//
  updateChosenCloth: async (req: Request, res: Response) => {
    try {
      console.log("updateChosenCloth");
      const id = req.params.id as string;
      const input = toClothUpdateInput(req.body);
      const result = await productService.updateChosenCloth(id, input);
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("ERROR: updateChosenCloth", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //* ----ACCESSORY----
  //!----- getAllAccessories -----//
  getAllAccessories: async (req: Request, res: Response) => {
    try {
      console.log("getAllAccessories");
      const { products, likeCounts, sortedByLikes } = await withLikeCounts(
        () => productService.getAllAccessories(),
        ProductType.ACCESSORY,
        req.query.sort,
      );
      const collabs = await productService.getAllCollabs();

      res.render("accessories", {
        accessories: products,
        collabs,
        getDiscountedPrice,
        formatColorStock,
        likeCounts,
        sortedByLikes,
        getLikeCount,
      });
    } catch (err) {
      console.log("ERROR: getAllAccessories", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
  //!----- createNewAccessory -----//
  createNewAccessory: async (req: SessionRequest, res: Response) => {
    try {
      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0)
        throw new Errors(HttpCode.INTERNAL_SERVER_ERROR, Message.CREATE_FAILED);

      const accessoryImages = files.map((file) => {
        const normalized = file.path.replace(/\\/g, "/");
        const index = normalized.indexOf("/uploads/");
        return index !== -1 ? normalized.slice(index + 1) : normalized;
      });
      const data: AccessoryInput = {
        collabId: req.body.collabId || undefined,
        accessoryName: req.body.accessoryName,
        accessoryPrice: Number(req.body.accessoryPrice),
        accessoryDiscount: toDiscount(req.body.accessoryDiscount),
        accessoryCategory: req.body.accessoryCategory,
        accessoryDescription: req.body.accessoryDescription,
        accessoryVariants:
          typeof req.body.accessoryVariants === "string"
            ? JSON.parse(req.body.accessoryVariants)
            : req.body.accessoryVariants,
        accessoryImages: accessoryImages,
      };

      await productService.createNewAccessory(data);

      res.send(
        `<script> alert("Successfully created!"); window.location.replace('/admin/accessory/all') </script>`,
      );
    } catch (err) {
      console.log("ERROR: createNewAccessory", err);
      const message =
        err instanceof Errors ? err.message : Message.SOMETHING_WENT_WRONG;
      res.send(
        `<script> alert("${message}"); window.location.replace('/admin/accessory/all') </script>`,
      );
    }
  },
  //!----- updateChosenAccessory -----//
  updateChosenAccessory: async (req: Request, res: Response) => {
    try {
      console.log("updateChosenAccessory");
      const id = req.params.id as string;
      const input = toAccessoryUpdateInput(req.body);
      const result = await productService.updateChosenAccessory(id, input);
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("ERROR: updateChosenAccessory", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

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
      const collabSlug =
        req.body.collabSlug ||
        collabName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)+/g, "");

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
