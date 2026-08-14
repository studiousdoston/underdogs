import mongoose from "mongoose";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { Cloth, ClothInput, ClothUpdateInput } from "../libs/types/cloth.js";
import ClothModel from "../schema/Cloth.model.js";
import { HandleMongooseError } from "../libs/utils/handleMongooseError.js";
import { shapeIntoMongooseObjectId } from "../libs/config.js";

class ClothService {
  private readonly clothModel: typeof ClothModel;

  constructor() {
    this.clothModel = ClothModel;
  }

  //* ------- SSR --------
  //!----- getAllClothes -----//
  public async getAllClothes(): Promise<Cloth[]> {
    const result = await this.clothModel.find().exec();
    //* This fetches all the clothes no filter
    if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    //* Unreachable Logic
    return result;
  }

  //!----- createNewCloths -----//
  public async createNewCloth(input: ClothInput): Promise<Cloth> {
    try {
      return await this.clothModel.create(input);
    } catch (err) {
      if (err instanceof mongoose.Error.ValidationError)
        HandleMongooseError(err);
      console.error("ERROR, model: createNewCloth:", err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
  }

  //!----- updateChosenProduct -----//
  public async updateChosenCloth(
    id: string,
    input: ClothUpdateInput,
  ): Promise<Cloth> {
    const objectId = shapeIntoMongooseObjectId(id);
    const result = await this.clothModel
      .findOneAndUpdate({ _id: objectId }, input, { returnDocument: "after" })
      .exec();
    if (!result) throw new Errors(HttpCode.NOT_MODIFIED, Message.UPDATE_FAILED);

    return result;
  }
}
export default ClothService;
