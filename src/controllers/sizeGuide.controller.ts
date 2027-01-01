import { Request, Response } from "express";
import Errors, { HttpCode } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import { buildPlaceUrl, readPlace } from "../libs/utils/sizeGuidePlace.js";
import SizeGuideService from "../models/SizeGuide.service.js";

const sizeGuideService = new SizeGuideService();

const sizeGuideController: T = {
  //* ------- SSR --------

  //!----- getSizeGuidePage -----//
  getSizeGuidePage: async (req: Request, res: Response) => {
    try {
      console.log("getSizeGuidePage");
      const page = await sizeGuideService.getPage(readPlace(req.query));
      res.set("Cache-Control", "no-store"); //* so the back button never shows an old table
      res.render("size-guides", { page, buildPlaceUrl });
    } catch (err) {
      console.log("ERROR: getSizeGuidePage", err);
      res.redirect("/admin");
    }
  },

  //* ------- AJAX --------

  //!----- createSizeGuide -----//
  createSizeGuide: async (req: Request, res: Response) => {
    try {
      console.log("createSizeGuide");
      const result = await sizeGuideService.createGuide(req.body ?? {});
      res.status(HttpCode.CREATED).json({ data: result });
    } catch (err) {
      console.log("ERROR: createSizeGuide", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- updateSizeGuide -----//
  updateSizeGuide: async (req: Request, res: Response) => {
    try {
      console.log("updateSizeGuide");
      const result = await sizeGuideService.updateGuide(
        req.params.id,
        req.body ?? {},
      );
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("ERROR: updateSizeGuide", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- deleteSizeGuide -----//
  deleteSizeGuide: async (req: Request, res: Response) => {
    try {
      console.log("deleteSizeGuide");
      await sizeGuideService.deleteGuide(req.params.id);
      res.status(HttpCode.OK).json({ data: { deleted: true } });
    } catch (err) {
      console.log("ERROR: deleteSizeGuide", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //* ------- SPA --------

  //!----- getSizeGuides -----//
  getSizeGuides: async (req: Request, res: Response) => {
    try {
      console.log("getSizeGuides");
      const result = await sizeGuideService.getAllGuides();
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, getSizeGuides: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- getProductSizeGuide -----//
  getProductSizeGuide: async (req: Request, res: Response) => {
    try {
      console.log("getProductSizeGuide");
      const result = await sizeGuideService.getProductGuide(
        req.params.id as string,
      );
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, getProductSizeGuide: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
};

export default sizeGuideController;
