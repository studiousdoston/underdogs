import type { Request, Response } from "express";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import ClothService from "../models/Product.service.js";
import { AdminRequest } from "../libs/types/member.js";
import { ClothInput } from "../libs/types/cloth.js";
import { AccessoryInput } from "../libs/types/accessory.js";
import ProductService from "../models/Product.service.js";

const productService = new ProductService();

const productController: T = {
  //* ------- SSR --------

  //* ----CLOTH----
  //!----- getAllClothes -----//
  getAllClothes: async (req: Request, res: Response) => {
    try {
      console.log("getAllProducts");
      const data = await productService.getAllClothes();
      //* Gets the data came service.getAllProducts.

      res.render("clothes", { clothes: data });
      //* Sends the data to EJS so that it can render as needed
    } catch (err) {
      console.log("ERROR: getAllClothes", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
  //!----- createNewCloth -----//
  createNewCloth: async (req: AdminRequest, res: Response) => {
    try {
      console.log("createNewCloth");
      console.log("BODY:", req.body);
      console.log("FILES:", req.files);

      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0)
        throw new Errors(HttpCode.INTERNAL_SERVER_ERROR, Message.CREATE_FAILED);

      const clothImages = files.map((file) => file.path.replace(/\\/g, "/"));

      const data: ClothInput = {
        collabId: req.body.collabId || undefined,
        clothName: req.body.clothName,
        clothPrice: Number(req.body.clothPrice),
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
      const result = await productService.updateChosenCloth(id, req.body);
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
      const data = await productService.getAllAccessories();

      res.render("accessories", { accessories: data });
    } catch (err) {
      console.log("ERROR: getAllAccessories", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
  //!----- createNewAccessory -----//
  createNewAccessory: async (req: AdminRequest, res: Response) => {
    try {
      console.log("createNewAccessory");
      console.log("BODY:", req.body);
      console.log("FILES:", req.files);

      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0)
        throw new Errors(HttpCode.INTERNAL_SERVER_ERROR, Message.CREATE_FAILED);

      const accessoryImages = files.map((file) =>
        file.path.replace(/\\/g, "/"),
      );

      const data: AccessoryInput = {
        collabId: req.body.collabId || undefined,
        accessoryName: req.body.accessoryName,
        accessoryPrice: Number(req.body.accessoryPrice),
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
      const { accessoryStatus } = req.body;
      const result = await productService.updateChosenAccessory(id, {accessoryStatus});
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("ERROR: updateChosenAccessory", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
};

export default productController;
