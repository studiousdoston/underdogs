import { PipelineStage } from "mongoose";
import { ProductGender } from "../libs/enums/product.enum.js";
import {
  Menu,
  MenuCollab,
  MenuProduct,
  MenuSection,
} from "../libs/types/menu.js";
import { isActiveProduct } from "../libs/utils/catalogQuery.js";
import { fitsPerson } from "../libs/utils/productGender.js";
import { firstPhotoExpr } from "../libs/utils/productPhoto.js";
import {
  getProductSource,
  ProductSource,
} from "../libs/utils/productSources.js";
import ProductService from "./Product.service.js";

const MAX_COLLABS = 8;

//* What one query finds for a section
interface SectionParts {
  categories: { _id: string }[];
  sale: unknown[];
  products: MenuProduct[];
}

//* The hover menu of the storefront. It loads on every visit: one query per section, never whole products
class MenuService {
  private readonly productService: ProductService;

  constructor() {
    this.productService = new ProductService();
  }

  //!----- getMenu -----//
  public async getMenu(): Promise<Menu> {
    const clothes = getProductSource("cloth");
    const [men, women, accessories, collabs] = await Promise.all([
      this.getSection(clothes, ProductGender.MEN),
      this.getSection(clothes, ProductGender.WOMEN),
      this.getSection(getProductSource("accessory")),
      this.getCollabs(),
    ]);
    return { men, women, accessories, collabs };
  }

  //*     HELPERS     *//
  //!----- getSection -----//
  private async getSection(
    source: ProductSource,
    person?: ProductGender,
  ): Promise<MenuSection> {
    const [parts] = await source.model
      .aggregate<SectionParts>([
        {
          $match: {
            ...isActiveProduct(source.prefix),
            ...fitsPerson(source, person),
          },
        },
        this.smallStage(source),
        this.partsStage(),
      ])
      .exec();

    const found = parts.categories.map(({ _id }) => _id);
    return {
      categories: source.rules.categories.filter((value) =>
        found.includes(value),
      ),
      hasSale: parts.sale.length > 0,
      product: parts.products[0] ?? null,
    };
  }

  //!----- smallStage -----//
  //* Only the fields the menu needs, with the same names for both types
  private smallStage({ prefix }: ProductSource): PipelineStage.Project {
    return {
      $project: {
        name: `$${prefix}Name`,
        category: `$${prefix}Category`,
        discount: `$${prefix}Discount`,
        photo: firstPhotoExpr(prefix),
        createdAt: 1,
      },
    };
  }

  //!----- partsStage -----//
  private partsStage(): PipelineStage.Facet {
    return {
      $facet: {
        categories: [{ $group: { _id: "$category" } }],
        sale: [
          { $match: { discount: { $gt: 0 } } },
          { $limit: 1 },
          { $project: { _id: 1 } },
        ],
        products: [
          { $match: { photo: { $ne: null } } },
          { $sort: { createdAt: -1, _id: -1 } },
          { $limit: 1 },
          { $project: { name: 1, photo: 1 } },
        ],
      },
    };
  }

  //!----- getCollabs -----//
  private async getCollabs(): Promise<MenuCollab[]> {
    const collabs = await this.productService.getCollections(MAX_COLLABS);
    return collabs.map(({ collabName, collabSlug, collabImage }) => ({
      name: collabName,
      slug: collabSlug,
      photo: collabImage ?? null,
    }));
  }
}

export default MenuService;
