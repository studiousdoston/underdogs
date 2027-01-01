import { DEFAULT_GENDER, ProductGender } from "../libs/enums/product.enum.js";
import { ProductType } from "../libs/enums/like.enum.js";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { T } from "../libs/types/common.js";
import { ProductRules } from "../libs/types/product.js";
import {
  CategorySizeGuide,
  ProductSizeGuide,
  ShownSizeGuide,
  SizeGuide,
  SizeGuideGroup,
  SizeGuidePage,
  SizeGuidePlace,
  SizeGuideTable,
  TitledSizeGuide,
} from "../libs/types/sizeGuide.js";
import { isDuplicateKey } from "../libs/utils/duplicateKey.js";
import { withValidationErrors } from "../libs/utils/handleMongooseError.js";
import { isObjectIdText } from "../libs/utils/objectId.js";
import {
  formatCategory,
  formatGender,
  formatSize,
} from "../libs/utils/productFormat.js";
import {
  findSourceByType,
  getProductSource,
  PRODUCT_TYPES,
  ProductSource,
} from "../libs/utils/productSources.js";
import { toSizeGuideTable } from "../libs/utils/sizeGuideInput.js";
import {
  formatPlace,
  formatPlaceTitle,
  toPlace,
} from "../libs/utils/sizeGuidePlace.js";
import {
  getGuideSizes,
  MAX_MEASUREMENTS,
  toShownTable,
} from "../libs/utils/sizeGuideTable.js";
import SizeGuideModel from "../schema/SizeGuide.model.js";

const OWN_TITLE = "This product";

type GuideKey = Pick<SizeGuide, "productType" | "category" | "gender">;

//* The size tables of the categories, and the table a customer sees for a product
class SizeGuideService {
  private readonly sizeGuideModel: typeof SizeGuideModel;

  constructor() {
    this.sizeGuideModel = SizeGuideModel;
  }

  //* ------- ADMIN --------
  //!----- getPage -----//
  //* Everything the page "Size guides" needs. guide is null if this table doesn't exist
  public async getPage(place: SizeGuidePlace): Promise<SizeGuidePage> {
    const { type, category, gender } = place;
    const source = getProductSource(type);
    const [keys, guide] = await Promise.all([
      this.sizeGuideModel
        .find()
        .select("productType category gender")
        .lean<GuideKey[]>()
        .exec(),
      this.findCategoryGuide({ productType: source.type, category, gender }),
    ]);

    return {
      groups: PRODUCT_TYPES.map((name) => this.toGroup(name, keys)),
      genders: this.toGenders(source.type, category, keys),
      place,
      categoryName: formatCategory(category),
      label: formatPlace(category, gender),
      sizes: getGuideSizes(source.rules, category).map((value) => ({
        value,
        name: formatSize(value),
      })),
      maxMeasurements: MAX_MEASUREMENTS,
      guide,
    };
  }

  //!----- getCategoryGuides -----//
  //* All tables of one product type, for the product page
  public async getCategoryGuides(
    productType: ProductType,
  ): Promise<CategorySizeGuide[]> {
    return this.sizeGuideModel
      .find({ productType })
      .select("category gender measurements rows")
      .lean<CategorySizeGuide[]>()
      .exec();
  }

  //!----- createGuide -----//
  //* raw: the body with type, category, for and the table
  public async createGuide(raw: T): Promise<SizeGuide> {
    const { type, category, gender } = toPlace(raw);
    const source = getProductSource(type);
    const table = this.toTable(source, category, raw);
    try {
      return await withValidationErrors(
        this.sizeGuideModel.create({
          productType: source.type,
          category,
          gender,
          ...table,
        }),
      );
    } catch (err) {
      if (!isDuplicateKey(err)) throw err;
      throw new Errors(
        HttpCode.BAD_REQUEST,
        `There is already a table for ${formatPlace(category, gender)}. Please reload the page to see it.`,
      );
    }
  }

  //!----- updateGuide -----//
  //* Only the measurements and the numbers can be changed, never which table it is
  public async updateGuide(id: unknown, raw: T): Promise<SizeGuide> {
    const guide = isObjectIdText(id)
      ? await this.sizeGuideModel.findById(id).lean<SizeGuide>().exec()
      : null;
    if (!guide) throw this.notFound();

    const source = findSourceByType(guide.productType);
    const result = await this.sizeGuideModel
      .findByIdAndUpdate(
        id,
        { $set: this.toTable(source, guide.category, raw) },
        { returnDocument: "after", runValidators: true },
      )
      .exec();
    if (!result) throw this.notFound();
    return result;
  }

  //!----- deleteGuide -----//
  public async deleteGuide(id: unknown): Promise<void> {
    const result = isObjectIdText(id)
      ? await this.sizeGuideModel.findByIdAndDelete(id).exec()
      : null;
    if (!result) throw this.notFound();
  }

  //* ------- SPA --------
  //!----- getAllGuides -----//
  //* The tables of all categories, without the own tables of products
  public async getAllGuides(): Promise<ShownSizeGuide[]> {
    const lists = await Promise.all(
      PRODUCT_TYPES.map((type) => this.getShownGuides(type)),
    );
    return lists.flat();
  }

  //!----- getProductGuide -----//
  //* The own table, else the one for its category and "for", else null
  public async getProductGuide(id: string): Promise<ProductSizeGuide | null> {
    const { source, product } = await this.findProduct(id);
    const { prefix, type, rules } = source;
    const category: string = product[`${prefix}Category`];
    const sizes = getGuideSizes(rules, category);

    const own = toShownTable(product[`${prefix}SizeGuide`], sizes);
    if (own) return { isOwn: true, title: OWN_TITLE, ...own };

    const gender: ProductGender =
      product[`${prefix}Gender`] ?? DEFAULT_GENDER[type];
    const guide = await this.findCategoryGuide({
      productType: type,
      category,
      gender,
    });
    const shown = guide && this.toShownGuide(rules, guide);
    return shown && { isOwn: false, ...shown };
  }

  //*     HELPERS     *//
  //!----- getShownGuides -----//
  //* Of one product type, in the order of its categories and of ProductGender
  private async getShownGuides(type: string): Promise<ShownSizeGuide[]> {
    const { type: productType, rules } = getProductSource(type);
    const guides = await this.getCategoryGuides(productType);
    const places = rules.categories.flatMap((category) =>
      Object.values(ProductGender).map((gender) => ({ category, gender })),
    );

    return places.flatMap(({ category, gender }) => {
      const guide = guides.find(
        (one) => one.category === category && one.gender === gender,
      );
      const shown = guide && this.toShownGuide(rules, guide);
      return shown ? [{ type, category, gender, ...shown }] : [];
    });
  }

  //!----- toShownGuide -----//
  //* A category table for customers, with its title. null if it has nothing to show
  private toShownGuide(
    rules: ProductRules,
    { category, gender, ...table }: CategorySizeGuide,
  ): TitledSizeGuide | null {
    const shown = toShownTable(table, getGuideSizes(rules, category));
    return shown && { title: formatPlaceTitle(category, gender), ...shown };
  }

  //!----- toGroup -----//
  private toGroup(type: string, keys: GuideKey[]): SizeGuideGroup {
    const { type: productType, names, rules } = getProductSource(type);
    return {
      type,
      name: names.list,
      categories: rules.categories.map((value) => ({
        value,
        name: formatCategory(value),
        count: keys.filter(
          (key) => key.productType === productType && key.category === value,
        ).length,
      })),
    };
  }

  //!----- toGenders -----//
  private toGenders(
    productType: ProductType,
    category: string,
    keys: GuideKey[],
  ): SizeGuidePage["genders"] {
    return Object.values(ProductGender).map((value) => ({
      value,
      name: formatGender(value),
      hasTable: keys.some(
        (key) =>
          key.productType === productType &&
          key.category === category &&
          key.gender === value,
      ),
    }));
  }

  //!----- toTable -----//
  private toTable(
    { rules }: ProductSource,
    category: string,
    raw: T,
  ): SizeGuideTable {
    return toSizeGuideTable(raw, getGuideSizes(rules, category));
  }

  //!----- findCategoryGuide -----//
  private async findCategoryGuide(
    key: GuideKey,
  ): Promise<CategorySizeGuide | null> {
    return this.sizeGuideModel
      .findOne(key)
      .select("category gender measurements rows")
      .lean<CategorySizeGuide>()
      .exec();
  }

  //!----- findProduct -----//
  //* Only the fields that decide the table. The product can be of either type
  private async findProduct(
    id: string,
  ): Promise<{ source: ProductSource; product: T }> {
    for (const type of isObjectIdText(id) ? PRODUCT_TYPES : []) {
      const source = getProductSource(type);
      const { model, prefix } = source;
      const product = await model
        .findById(id)
        .select(`${prefix}Category ${prefix}Gender ${prefix}SizeGuide`)
        .lean<T>()
        .exec();
      if (product) return { source, product };
    }
    throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
  }

  //!----- notFound -----//
  private notFound(): Errors {
    return new Errors(
      HttpCode.NOT_FOUND,
      "This table was not found. Maybe it was deleted. Please reload the page.",
    );
  }
}

export default SizeGuideService;
