import { ClientSession } from "mongoose";
import { shapeIntoMongooseObjectId } from "../libs/config.js";
import Errors, { HttpCode } from "../libs/Errors.js";
import {
  Collab,
  CollabInput,
  CollabListPage,
} from "../libs/types/collab.js";
import { AdminListQuery } from "../libs/utils/adminList.js";
import { toCollabSlug } from "../libs/utils/collabSlug.js";
import { withValidationErrors } from "../libs/utils/handleMongooseError.js";
import { isObjectIdText } from "../libs/utils/objectId.js";
import { DEFAULT_PAGE_SIZE, findPage } from "../libs/utils/pagination.js";
import { containsText } from "../libs/utils/searchText.js";
import CollabModel from "../schema/Collab.model.js";

//* Status of a collab in the address and the dropdowns; the database has isActive
export const COLLAB_ACTIVE = "ACTIVE";
export const COLLAB_INACTIVE = "INACTIVE";

const IGNORE_CASE = { locale: "en", strength: 2 };

interface CheckOptions {
  session?: ClientSession | null;
  hint?: string;
}

//* The collabs for the admin
class CollabService {
  private readonly collabModel: typeof CollabModel;

  constructor() {
    this.collabModel = CollabModel;
  }

  //!----- getCollabs -----//
  //* One page of the list, newest first. A page past the end gives the last page
  public async getCollabs(query: AdminListQuery): Promise<CollabListPage> {
    const filter = {
      ...(query.search && { collabName: containsText(query.search) }),
      ...(query.status && { isActive: query.status === COLLAB_ACTIVE }),
    };
    const total = await this.collabModel.countDocuments(filter).exec();
    const { page, totalPages } = findPage(total, query.page);

    const rows = await this.collabModel
      .find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * DEFAULT_PAGE_SIZE)
      .limit(DEFAULT_PAGE_SIZE)
      .lean<Collab[]>()
      .exec();
    return { rows, total, page, totalPages };
  }

  //!----- createCollab -----//
  //* Raw values from the body. Without a slug it is made from the name
  public async createCollab(input: CollabInput): Promise<Collab> {
    const collabName = this.toText(input.collabName);
    if (!collabName)
      throw new Errors(HttpCode.BAD_REQUEST, "Please enter a name.");
    const collabSlug = this.toText(input.collabSlug) || toCollabSlug(collabName);
    await this.checkIsNew(collabName, collabSlug);
    return this.saveNewCollab({
      collabName,
      collabSlug,
      collabDesc: this.toText(input.collabDesc),
      isActive: this.toIsActive(input.isActive),
    });
  }

  //!----- updateCollabStatus -----//
  //* Raw values from the request. Only isActive can be changed
  public async updateCollabStatus(
    collabId: unknown,
    isActive: unknown,
  ): Promise<Collab> {
    if (!isObjectIdText(collabId))
      throw new Errors(HttpCode.BAD_REQUEST, "This collab id is not valid.");

    const result = await this.collabModel
      .findOneAndUpdate(
        { _id: shapeIntoMongooseObjectId(collabId) },
        { $set: { isActive: this.toIsActive(isActive) } },
        { returnDocument: "after" },
      )
      .exec();
    if (!result)
      throw new Errors(HttpCode.NOT_FOUND, "This collab was not found.");
    return result;
  }

  //!----- checkIsNew -----//
  //* For every new collab, also one from the product page. hint: a sentence after "There is already a collab called ..."
  public async checkIsNew(
    collabName: string,
    collabSlug: string,
    { session = null, hint = "" }: CheckOptions = {},
  ): Promise<void> {
    await this.checkName(collabName, hint, session);
    await this.checkSlug(collabSlug, session);
  }

  //*     HELPERS     *//
  //!----- checkName -----//
  //* Upper and lower case are the same; the message has the name as it is saved
  private async checkName(
    collabName: string,
    hint: string,
    session: ClientSession | null,
  ): Promise<void> {
    const existing = await this.collabModel
      .findOne({ collabName })
      .collation(IGNORE_CASE)
      .session(session)
      .exec();
    if (!existing) return;

    const message = `There is already a collab called ${existing.collabName}.`;
    throw new Errors(HttpCode.BAD_REQUEST, hint ? `${message} ${hint}` : message);
  }

  //!----- checkSlug -----//
  //* Slugs are unique: "Nike!" would get the slug of "Nike"
  private async checkSlug(
    collabSlug: string,
    session: ClientSession | null,
  ): Promise<void> {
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
  }

  //!----- saveNewCollab -----//
  //* 11000: the same collab was created at the same moment, so now the check finds it
  private async saveNewCollab(input: CollabInput): Promise<Collab> {
    try {
      return await withValidationErrors(this.collabModel.create(input));
    } catch (err: any) {
      if (err.code === 11000)
        await this.checkIsNew(input.collabName, input.collabSlug);
      throw err;
    }
  }

  //!----- toText -----//
  private toText(value: unknown): string {
    return typeof value === "string" ? value.trim() : "";
  }

  //!----- toIsActive -----//
  //* Only true or false, never a text like "false"
  private toIsActive(value: unknown): boolean {
    if (typeof value !== "boolean")
      throw new Errors(HttpCode.BAD_REQUEST, "Please choose active or inactive.");
    return value;
  }
}

export default CollabService;
