import { Request, Response } from "express";
import Errors, { HttpCode } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import {
  hasFilters,
  ListFilter,
  readStatusListQuery,
  toListLinks,
} from "../libs/utils/adminList.js";
import orderFormat from "../libs/utils/orderFormat.js";
import { MAX_SEARCH } from "../libs/utils/searchText.js";
import CollabService, {
  COLLAB_ACTIVE,
  COLLAB_INACTIVE,
} from "../models/Collab.service.js";

const collabService = new CollabService();

const LIST_PATH = "/admin/collab/all";
const STATUS_FILTER: ListFilter = {
  name: "status",
  label: "Status",
  choices: [
    { value: COLLAB_ACTIVE, name: "Active" },
    { value: COLLAB_INACTIVE, name: "Inactive" },
  ],
};

const adminCollabController: T = {
  //* ------- SSR --------

  //!----- getCollabList -----//
  //* A page past the end redirects to the last page with the same filters
  getCollabList: async (req: Request, res: Response) => {
    try {
      console.log("getCollabList");
      const query = readStatusListQuery(req.query, STATUS_FILTER);
      const list = await collabService.getCollabs(query);
      const links = toListLinks(LIST_PATH, query);
      if (list.page !== query.page) return res.redirect(links.page(list.page));

      res.set("Cache-Control", "no-store"); //* so the back button never shows an old status
      res.render("collabs", {
        ...list,
        query,
        links,
        filters: [STATUS_FILTER],
        isFiltered: hasFilters(query),
        maxSearch: MAX_SEARCH,
        format: orderFormat,
      });
    } catch (err) {
      console.log("ERROR: getCollabList", err);
      res.redirect("/admin");
    }
  },

  //* ------- AJAX --------

  //!----- createCollab -----//
  createCollab: async (req: Request, res: Response) => {
    try {
      console.log("createCollab");
      const result = await collabService.createCollab(req.body ?? {});
      res.status(HttpCode.CREATED).json({ data: result });
    } catch (err) {
      console.log("ERROR: createCollab", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },

  //!----- updateCollabStatus -----//
  //* Only isActive is read from the body; the service checks it
  updateCollabStatus: async (req: Request, res: Response) => {
    try {
      console.log("updateCollabStatus");
      const result = await collabService.updateCollabStatus(
        req.params.id,
        req.body?.isActive,
      );
      res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
      console.log("ERROR: updateCollabStatus", err);
      if (err instanceof Errors) res.status(err.code).json(err);
      else res.status(Errors.standard.code).json(Errors.standard);
    }
  },
};

export default adminCollabController;
