import mongoose, { ClientSession, HydratedDocument, Model } from "mongoose";
import {
  AccessoryCategory,
  AccessorySize,
  AccessoryStatus,
} from "../libs/enums/accessory.enum.js";
import {
  ClothCategory,
  ClothSize,
  ClothStatus,
} from "../libs/enums/cloth.enum.js";
import { ProductType } from "../libs/enums/like.enum.js";
import {
  DEFAULT_GENDER,
  ProductGender,
} from "../libs/enums/product.enum.js";
import Errors, { HttpCode } from "../libs/Errors.js";
import { Collab } from "../libs/types/collab.js";
import { T } from "../libs/types/common.js";
import {
  ColorEntry,
  ColorInput,
  Product,
  ProductOptions,
  ProductPage,
  ProductRules,
  ProductSaveInput,
  SizeStock,
} from "../libs/types/product.js";
import { getAllowedAccessorySizes } from "../libs/utils/accessorySizeValidator.js";
import { toCollabSlug } from "../libs/utils/collabSlug.js";
import { withValidationErrors } from "../libs/utils/handleMongooseError.js";
import { isObjectIdText } from "../libs/utils/objectId.js";
import {
  COLORS,
  getColors,
  MAX_COLOR_IMAGES,
} from "../libs/utils/productColors.js";
import {
  formatColor,
  formatGender,
  formatSize,
} from "../libs/utils/productFormat.js";
import { toProductInput } from "../libs/utils/productInput.js";
import {
  deleteNewPhotos,
  findNewPhotos,
  NewPhotoPaths,
  saveNewPhotos,
} from "../libs/utils/productPhotos.js";
import AccessoryModel from "../schema/Accessory.model.js";
import ClothModel from "../schema/Cloth.model.js";
import CollabModel from "../schema/Collab.model.js";

//* Everything that differs between the product types. prefix: of the field names, like clothName
interface ProductSource {
  type: ProductType;
  model: Model<any>;
  prefix: string;
  folder: string;
  rules: ProductRules;
}

const CLOTH_SIZES = Object.values(ClothSize);
const IGNORE_CASE = { locale: "en", strength: 2 };

//* The keys are the :type in the URL
const SOURCES = new Map<string, ProductSource>([
  [
    "cloth",
    {
      type: ProductType.CLOTH,
      model: ClothModel,
      prefix: "cloth",
      folder: "uploads/clothes",
      rules: {
        statuses: Object.values(ClothStatus),
        categories: Object.values(ClothCategory),
        sizes: CLOTH_SIZES,
        getAllowedSizes: () => CLOTH_SIZES,
      },
    },
  ],
  [
    "accessory",
    {
      type: ProductType.ACCESSORY,
      model: AccessoryModel,
      prefix: "accessory",
      folder: "uploads/accessories",
      rules: {
        statuses: Object.values(AccessoryStatus),
        categories: Object.values(AccessoryCategory),
        sizes: Object.values(AccessorySize),
        getAllowedSizes: (category) =>
          getAllowedAccessorySizes(category as AccessoryCategory),
      },
    },
  ],
]);

//* Creates or saves a whole product with its colors, for the admin
class ProductSaveService {
  private readonly collabModel: typeof CollabModel;

  constructor() {
    this.collabModel = CollabModel;
  }

  //!----- getPage -----//
  //* Everything the product page needs. Without an id: an empty form, product is null
  public async getPage(type: string, id?: string): Promise<ProductPage> {
    const source = this.getSource(type);
    const product =
      id === undefined ? null : await this.findProduct(source, id);
    return { type, options: this.getOptions(source), product };
  }

  //!----- saveProduct -----//
  //* Without an id a new product is created. json: the raw text from the form; files: "new:0" is the first one
  public async saveProduct(
    type: string,
    json: unknown,
    files: Buffer[],
    id?: string,
  ): Promise<Product> {
    const source = this.getSource(type);
    const input = toProductInput(json, source.rules);
    const newPhotos = findNewPhotos(input.colors, files);

    const newPaths = await saveNewPhotos(source.folder, newPhotos);
    try {
      return await this.writeProduct(source, input, newPaths, id);
    } catch (err) {
      await deleteNewPhotos(source.folder, newPaths);
      throw err;
    }
  }

  //*     HELPERS     *//
  //!----- getSource -----//
  private getSource(type: string): ProductSource {
    const source = SOURCES.get(type);
    if (!source)
      throw new Errors(HttpCode.NOT_FOUND, "This product type doesn't exist.");
    return source;
  }

  //!----- getOptions -----//
  //* All choices of the form, with their names as the admin reads them
  private getOptions({ type, rules }: ProductSource): ProductOptions {
    return {
      statuses: rules.statuses,
      categories: rules.categories.map((value) => ({
        value,
        sizes: rules.getAllowedSizes(value),
      })),
      sizes: rules.sizes.map((value) => ({ value, name: formatSize(value) })),
      genders: Object.values(ProductGender).map((value) => ({
        value,
        name: formatGender(value),
      })),
      defaultGender: DEFAULT_GENDER[type],
      colors: COLORS.map((value) => ({ value, name: formatColor(value) })),
      maxPhotos: MAX_COLOR_IMAGES,
    };
  }

  //!----- writeProduct -----//
  //* Reads the stock and writes it in one transaction: a payment in between is a conflict, and this runs again
  private async writeProduct(
    source: ProductSource,
    input: ProductSaveInput,
    newPaths: NewPhotoPaths,
    id?: string,
  ): Promise<Product> {
    return mongoose.connection.transaction(async (session) => {
      const product =
        id === undefined
          ? new source.model()
          : await this.findProduct(source, id, session);
      const colors = this.buildColors(input.colors, getColors(product), newPaths);
      const collab = await this.getCollabField(input, session);

      product.set({ ...this.toFields(source.prefix, input, colors), ...collab });
      return withValidationErrors(product.save({ session }));
    });
  }

  //!----- findProduct -----//
  private async findProduct(
    { model }: ProductSource,
    id: string,
    session?: ClientSession,
  ): Promise<HydratedDocument<any>> {
    const product = isObjectIdText(id)
      ? await model.findById(id).session(session ?? null).exec()
      : null;
    if (!product)
      throw new Errors(HttpCode.NOT_FOUND, "This product was not found.");
    return product;
  }

  //!----- toFields -----//
  //* Only these fields are ever written. The old images and variants are a copy of the first color,
  //* because the storefront still reads them
  private toFields(
    prefix: string,
    input: ProductSaveInput,
    colors: ColorEntry<SizeStock>[],
  ): T {
    const [{ images, variants }] = colors;
    return {
      [`${prefix}Name`]: input.name,
      [`${prefix}Price`]: input.price,
      [`${prefix}Category`]: input.category,
      [`${prefix}Description`]: input.description,
      [`${prefix}Colors`]: colors,
      [`${prefix}Images`]: images,
      [`${prefix}Variants`]: variants,
      ...(input.discount !== undefined && {
        [`${prefix}Discount`]: input.discount,
      }),
      ...(input.gender !== undefined && { [`${prefix}Gender`]: input.gender }),
      ...(input.status !== undefined && { [`${prefix}Status`]: input.status }),
    };
  }

  //* COLORS
  //!----- buildColors -----//
  //* The new color list. Colors and sizes that weren't sent are left out, which removes them
  private buildColors(
    inputs: ColorInput[],
    current: ColorEntry<SizeStock>[],
    newPaths: NewPhotoPaths,
  ): ColorEntry<SizeStock>[] {
    const ownPaths = new Set(current.flatMap(({ images }) => [...images]));

    return inputs.map((input) => ({
      color: input.color,
      images: input.photos.map(
        (photo) => newPaths.get(photo) ?? this.toOwnPath(photo, input, ownPaths),
      ),
      variants: this.buildVariants(
        input,
        current.find(({ color }) => color === input.color)?.variants ?? [],
      ),
    }));
  }

  //!----- toOwnPath -----//
  //* An existing photo may come from any color of this product, but not from anywhere else
  private toOwnPath(
    photo: string,
    { color }: ColorInput,
    ownPaths: Set<string>,
  ): string {
    if (!ownPaths.has(photo))
      throw new Errors(
        HttpCode.BAD_REQUEST,
        `${formatColor(color)}: a photo doesn't belong to this product.`,
      );
    return photo;
  }

  //!----- buildVariants -----//
  //* New stock = stock in the database + change; a new size starts at 0
  private buildVariants(
    { color, sizes }: ColorInput,
    current: SizeStock[],
  ): SizeStock[] {
    return sizes.map(({ size, change }) => {
      const left = current.find((variant) => variant.size === size)?.stock ?? 0;
      const stock = left + change;
      if (stock < 0)
        throw new Errors(
          HttpCode.BAD_REQUEST,
          `${formatColor(color)} ${formatSize(size)}: only ${left} left.`,
        );
      return { size, stock };
    });
  }

  //* COLLAB
  //!----- getCollabField -----//
  //* Empty if no collab was sent; undefined as the value removes it from the product
  private async getCollabField(
    { collabId, newCollabName }: ProductSaveInput,
    session: ClientSession,
  ): Promise<{ collabId?: Collab["_id"] }> {
    if (newCollabName)
      return { collabId: await this.findOrCreateCollab(newCollabName, session) };
    if (collabId === undefined) return {};
    if (collabId === null) return { collabId: undefined };

    const collab = await this.collabModel
      .findById(collabId)
      .session(session)
      .exec();
    if (!collab)
      throw new Errors(HttpCode.BAD_REQUEST, "This collab was not found.");
    return { collabId: collab._id };
  }

  //!----- findOrCreateCollab -----//
  //* Inside the transaction, so a failed save leaves no new collab behind
  private async findOrCreateCollab(
    collabName: string,
    session: ClientSession,
  ): Promise<Collab["_id"]> {
    const existing = await this.collabModel
      .findOne({ collabName })
      .collation(IGNORE_CASE)
      .session(session)
      .exec();
    if (existing) return existing._id;

    const collabSlug = await this.toFreeSlug(collabName, session);
    const [collab] = await this.collabModel.create(
      [{ collabName, collabSlug }],
      { session },
    );
    return collab._id;
  }

  //!----- toFreeSlug -----//
  //* Slugs are unique: "Nike!" would get the slug of "Nike"
  private async toFreeSlug(
    collabName: string,
    session: ClientSession,
  ): Promise<string> {
    const collabSlug = toCollabSlug(collabName);
    if (!collabSlug)
      throw new Errors(
        HttpCode.BAD_REQUEST,
        "The collab name needs a letter or a number.",
      );

    const similar = await this.collabModel
      .findOne({ collabSlug })
      .session(session)
      .exec();
    if (similar)
      throw new Errors(
        HttpCode.BAD_REQUEST,
        `There is already a similar collab: ${similar.collabName}.`,
      );
    return collabSlug;
  }
}

export default ProductSaveService;
