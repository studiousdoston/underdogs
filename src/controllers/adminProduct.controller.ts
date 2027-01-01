import { Request, Response } from "express";
import { ProductGender } from "../libs/enums/product.enum.js";
import { T } from "../libs/types/common.js";
import { ProductListQuery } from "../libs/types/product.js";
import orderFormat from "../libs/utils/orderFormat.js";
import {
  formatCategory,
  formatGender,
  formatStatus,
} from "../libs/utils/productFormat.js";
import {
  DEFAULT_SORT,
  hasFilters,
  ListFilter,
  toListLinks,
} from "../libs/utils/adminList.js";
import {
  buildProductUrl,
  LIKES_SORT,
  NO_COLLAB,
  NO_DISCOUNT,
  ON_SALE,
  readListQuery,
  STOCK_SORT,
  toListPath,
} from "../libs/utils/productList.js";
import {
  getProductSource,
  ProductSource,
} from "../libs/utils/productSources.js";
import { MAX_SEARCH } from "../libs/utils/searchText.js";
import { Collab } from "../libs/types/collab.js";
import AdminProductService from "../models/AdminProduct.service.js";
import ProductService from "../models/Product.service.js";

const adminProductService = new AdminProductService();
const productService = new ProductService();

const SORT_CHOICES = [
  { value: DEFAULT_SORT, name: "Newest" },
  { value: "popular", name: "Most sold" },
  { value: LIKES_SORT, name: "Most liked" },
  { value: STOCK_SORT, name: "Lowest stock" },
  { value: "price_asc", name: "Price: low to high" },
  { value: "price_desc", name: "Price: high to low" },
];

//!----- toFilterChoices -----//
//* The dropdowns above the list
const toFilterChoices = (
  { rules }: ProductSource,
  collabs: Collab[],
): ListFilter[] => [
  {
    name: "category",
    label: "Category",
    choices: rules.categories.map((value) => ({
      value,
      name: formatCategory(value),
    })),
  },
  {
    name: "collab",
    label: "Collab",
    choices: [
      { value: NO_COLLAB, name: "No collab" },
      ...collabs.map((collab) => ({
        value: String(collab._id),
        name: collab.collabName,
      })),
    ],
  },
  {
    name: "for",
    label: "For",
    choices: Object.values(ProductGender).map((value) => ({
      value,
      name: formatGender(value),
    })),
  },
  {
    name: "discount",
    label: "Discount",
    choices: [
      { value: ON_SALE, name: "On sale" },
      { value: NO_DISCOUNT, name: "No discount" },
    ],
  },
  {
    name: "status",
    label: "Status",
    choices: rules.statuses.map((value) => ({
      value,
      name: formatStatus(value),
    })),
  },
];

//!----- toLinks -----//
const toLinks = (type: string, query: ProductListQuery) => ({
  ...toListLinks(toListPath(type), query),
  product: (id: unknown) => buildProductUrl(type, String(id), query),
});

const adminProductController: T = {
  //* ------- SSR --------

  //!----- getProductList -----//
  //* A page past the end redirects to the last page with the same filters
  getProductList: async (req: Request, res: Response) => {
    try {
      console.log("getProductList");
      const type = req.params.type as string;
      const source = getProductSource(type);
      const collabs = await productService.getAllCollabs();
      const query = readListQuery(req.query, source, collabs);

      const list = await adminProductService.getProducts(source, query);
      const links = toLinks(type, query);
      if (list.page !== query.page) return res.redirect(links.page(list.page));

      res.set("Cache-Control", "no-store"); //* so the back button never shows old stock
      res.render("products", {
        ...list,
        query,
        names: source.names,
        filters: toFilterChoices(source, collabs),
        sorts: SORT_CHOICES,
        isFiltered: hasFilters(query),
        maxSearch: MAX_SEARCH,
        collabNames: new Map(collabs.map((c) => [String(c._id), c.collabName])),
        links,
        format: {
          ...orderFormat,
          formatCategory,
          formatGender,
          formatStatus,
        },
      });
    } catch (err) {
      console.log("ERROR: getProductList", err);
      res.redirect("/admin");
    }
  },
};

export default adminProductController;
