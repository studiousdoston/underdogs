import mongoose, { ClientSession } from "mongoose";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { shapeIntoMongooseObjectId } from "../libs/config.js";
import { AddressInput, MemberAddress } from "../libs/types/address.js";
import { withValidationErrors } from "../libs/utils/handleMongooseError.js";
import MemberModel from "../schema/Member.model.js";

const MAX_ADDRESSES = 3;
const ADDRESS_LIMIT = "You can save up to 3 addresses.";
const ADDRESS_NOT_FOUND = "Address is not found";
const NOTHING_TO_UPDATE = "Send postalCode, address or addressDetail to update";

class AddressService {
  private readonly memberModel: typeof MemberModel;

  constructor() {
    this.memberModel = MemberModel;
  }

  //!----- getAddresses -----//
  //* Returns the member's saved addresses
  public async getAddresses(memberId: string): Promise<MemberAddress[]> {
    return this.findAddresses(memberId);
  }

  //!----- getAddress -----//
  //* One of the member's own addresses, or null (also for ids that aren't valid ObjectIds)
  public async getAddress(
    memberId: string,
    addressId: string,
    session?: ClientSession,
  ): Promise<MemberAddress | null> {
    if (!mongoose.isValidObjectId(addressId)) return null;

    const member = await this.memberModel
      .findOne(this.addressFilter(memberId, addressId))
      .select({ "memberAddresses.$": 1 })
      .session(session ?? null)
      .lean()
      .exec();

    return member?.memberAddresses?.[0] ?? null;
  }

  //!----- addAddress -----//
  //* Adds an address (limit checked in the same update); the first one becomes the default
  public async addAddress(
    memberId: string,
    input: AddressInput,
  ): Promise<MemberAddress[]> {
    return mongoose.connection.transaction(async (session) => {
      await this.pushAddress(memberId, input, session);
      await this.ensureOneDefault(memberId, session);
      return this.findAddresses(memberId, session);
    });
  }

  //!----- updateAddress -----//
  //* Changes only the sent fields of one address; isDefault is never touched here
  public async updateAddress(
    memberId: string,
    addressId: string,
    input: AddressInput,
  ): Promise<MemberAddress[]> {
    const result = await withValidationErrors(
      this.memberModel
        .updateOne(
          this.addressFilter(memberId, addressId),
          { $set: this.toAddressSet(input) },
          { runValidators: true },
        )
        .exec(),
    );
    if (result.matchedCount === 0)
      throw new Errors(HttpCode.NOT_FOUND, ADDRESS_NOT_FOUND);

    return this.findAddresses(memberId);
  }

  //!----- deleteAddress -----//
  //* Removes an address; if it was the default, the first remaining one takes over
  public async deleteAddress(
    memberId: string,
    addressId: string,
  ): Promise<MemberAddress[]> {
    return mongoose.connection.transaction(async (session) => {
      await this.pullAddress(memberId, addressId, session);
      await this.ensureOneDefault(memberId, session);
      return this.findAddresses(memberId, session);
    });
  }

  //!----- setDefaultAddress -----//
  //* In one update: the chosen address becomes default and all others stop being default
  public async setDefaultAddress(
    memberId: string,
    addressId: string,
  ): Promise<MemberAddress[]> {
    const id = shapeIntoMongooseObjectId(addressId);
    const result = await this.memberModel
      .updateOne(
        this.addressFilter(memberId, addressId),
        {
          $set: {
            "memberAddresses.$[other].isDefault": false,
            "memberAddresses.$[chosen].isDefault": true,
          },
        },
        { arrayFilters: [{ "other._id": { $ne: id } }, { "chosen._id": id }] },
      )
      .exec();
    if (result.matchedCount === 0)
      throw new Errors(HttpCode.NOT_FOUND, ADDRESS_NOT_FOUND);

    return this.findAddresses(memberId);
  }

  //!----- pushAddress -----//
  //* Matches only while the member has fewer than 3 addresses, so parallel adds can't make a 4th
  private async pushAddress(
    memberId: string,
    input: AddressInput,
    session: ClientSession,
  ): Promise<void> {
    const result = await withValidationErrors(
      this.memberModel
        .updateOne(
          {
            _id: shapeIntoMongooseObjectId(memberId),
            [`memberAddresses.${MAX_ADDRESSES - 1}`]: { $exists: false },
          },
          { $push: { memberAddresses: { ...input, isDefault: false } } },
          { runValidators: true, session },
        )
        .exec(),
    );
    //* Members are never removed (only status DELETE), so no match means the limit is reached
    if (result.matchedCount === 0)
      throw new Errors(HttpCode.BAD_REQUEST, ADDRESS_LIMIT);
  }

  //!----- pullAddress -----//
  //* Removes one address; 404 if the member has no address with this id
  private async pullAddress(
    memberId: string,
    addressId: string,
    session: ClientSession,
  ): Promise<void> {
    const result = await this.memberModel
      .updateOne(
        this.addressFilter(memberId, addressId),
        {
          $pull: {
            memberAddresses: { _id: shapeIntoMongooseObjectId(addressId) },
          },
        },
        { session },
      )
      .exec();
    if (result.matchedCount === 0)
      throw new Errors(HttpCode.NOT_FOUND, ADDRESS_NOT_FOUND);
  }

  //!----- ensureOneDefault -----//
  //* If addresses exist but none is default, the first one becomes the default
  private async ensureOneDefault(
    memberId: string,
    session: ClientSession,
  ): Promise<void> {
    await this.memberModel
      .updateOne(
        {
          _id: shapeIntoMongooseObjectId(memberId),
          "memberAddresses.0": { $exists: true },
          "memberAddresses.isDefault": { $ne: true },
        },
        { $set: { "memberAddresses.0.isDefault": true } },
        { session },
      )
      .exec();
  }

  //!----- findAddresses -----//
  //* Reads the current address list (inside the transaction when a session is given)
  private async findAddresses(
    memberId: string,
    session?: ClientSession,
  ): Promise<MemberAddress[]> {
    const member = await this.memberModel
      .findById(shapeIntoMongooseObjectId(memberId))
      .select("memberAddresses")
      .session(session ?? null)
      .lean()
      .exec();
    if (!member) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

    return member.memberAddresses ?? [];
  }

  //!----- addressFilter -----//
  //* Matches the member only if they own an address with this id
  private addressFilter(memberId: string, addressId: string) {
    return {
      _id: shapeIntoMongooseObjectId(memberId),
      "memberAddresses._id": shapeIntoMongooseObjectId(addressId),
    };
  }

  //!----- toAddressSet -----//
  //* { address: "x" } -> { "memberAddresses.$.address": "x" }; 400 if nothing was sent
  private toAddressSet(input: AddressInput): Record<string, string> {
    const fields = Object.entries(input).filter(([, value]) => value !== undefined);
    if (fields.length === 0)
      throw new Errors(HttpCode.BAD_REQUEST, NOTHING_TO_UPDATE);

    return Object.fromEntries(
      fields.map(([key, value]) => [`memberAddresses.$.${key}`, value]),
    );
  }
}

export default AddressService;
