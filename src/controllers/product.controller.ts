import type { Request, Response } from "express";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import ClothService from "../models/Cloth.service.js";
import { AdminRequest } from "../libs/types/member.js";
import { ClothInput } from "../libs/types/cloth.js";

const clothService = new ClothService();

const productController: T = {
  //* ------- SSR --------
  //!----- getAllClothes -----//
  getAllClothes: async (req: Request, res: Response) => {
    try {
      console.log("getAllProducts");
      const data = await clothService.getAllClothes();
      //* Gets the data came from service.getAllProducts.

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

      await clothService.createNewCloth(data);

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

  //!----- updateChoseCloth -----//
  updateChosenCloth: async (req: Request, res: Response) => {
    try {
      console.log("updateChosenCloth");
      const id = req.params.id as string;
      const result = await clothService.updateChosenCloth(id, req.body);
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("ERROR: updateChosenCloth", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
};

export default productController;
