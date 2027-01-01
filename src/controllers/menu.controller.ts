import { Request, Response } from "express";
import Errors, { HttpCode } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import MenuService from "../models/Menu.service.js";

const menuService = new MenuService();

const menuController: T = {
  //* ------- SPA --------

  //!----- getMenu -----//
  getMenu: async (req: Request, res: Response) => {
    try {
      console.log("getMenu");
      const result = await menuService.getMenu();
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("Error, getMenu: ", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
};

export default menuController;
