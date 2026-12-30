import mongoose, { ClientSession } from "mongoose";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { shapeIntoMongooseObjectId } from "../libs/config.js";
import {
  Country,
  COUNTRY_CODES,
  DEFAULT_COUNTRY,
} from "../libs/enums/country.enum.js";
import { AddressInput, MemberAddress } from "../libs/types/address.js";
import { withValidationErrors } from "../libs/utils/handleMongooseError.js";
import MemberModel from "../schema/Member.model.js";

const MAX_ADDRESSES = 3;
const ADDRESS_LIMIT = "You can save up to 3 addresses.";
const ADDRESS_NOT_FOUND = "Address is not found";
const NOTHING_TO_UPDATE = "Send at least one address field to update";

const MAX_ADDRESS = 200;
const MAX_TEXT = 100; //* addressDetail, city and region
const KOREAN_POSTAL_CODE = /^\d{5}$/;
const FOREIGN_POSTAL_CODE = /^[A-Za-z0-9 -]{1,12}$/;

const COUNTRY_RULE = "Please choose a country from the list.";
const KOREAN_POSTAL_CODE_RULE = "Postal code must be exactly 5 digits.";
const FOREIGN_POSTAL_CODE_RULE =
  "Postal code can have letters, digits, spaces and hyphens, at most 12 characters.";

const ADDRESS_FIELDS = [
  "country",
  "postalCode",
  "address",
  "addressDetail",
  "city",
  "region",
] as const;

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

    const address = member?.memberAddresses?.[0];
    return address ? this.withCountry(address) : null;
  }

  //!----- addAddress -----//
  //* Adds an address (limit checked in the same update); the first one becomes the default.
  //* Without a country it is KR
  public async addAddress(
    memberId: string,
    input: AddressInput,
  ): Promise<MemberAddress[]> {
    const address = this.toValidAddress({ country: DEFAULT_COUNTRY }, input);

    return mongoose.connection.transaction(async (session) => {
      await this.pushAddress(memberId, address, session);
      await this.ensureOneDefault(memberId, session);
      return this.findAddresses(memberId, session);
    });
  }

  //!----- updateAddress -----//
  //* Merges the sent fields with the saved address, checks the complete result and saves it.
  //* A parallel change makes the transaction retry; isDefault is never touched here
  public async updateAddress(
    memberId: string,
    addressId: string,
    input: AddressInput,
  ): Promise<MemberAddress[]> {
    this.assertSomethingToUpdate(input);

    return mongoose.connection.transaction(async (session) => {
      const saved = await this.getAddress(memberId, addressId, session);
      if (!saved) throw new Errors(HttpCode.NOT_FOUND, ADDRESS_NOT_FOUND);

      const address = this.toValidAddress(saved, input);
      await this.saveAddress(memberId, addressId, address, session);
      return this.findAddresses(memberId, session);
    });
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

  //!----- saveAddress -----//
  //* Writes the complete address; fields it doesn't have are removed from the document
  private async saveAddress(
    memberId: string,
    addressId: string,
    address: AddressInput,
    session: ClientSession,
  ): Promise<void> {
    await withValidationErrors(
      this.memberModel
        .updateOne(
          this.addressFilter(memberId, addressId),
          this.toAddressUpdate(address),
          { runValidators: true, session },
        )
        .exec(),
    );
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

    return (member.memberAddresses ?? []).map(this.withCountry);
  }

  //!----- withCountry -----//
  //* Old addresses have no country and count as KR; only the answer changes, not the document
  private withCountry(address: MemberAddress): MemberAddress {
    return { ...address, country: address.country ?? DEFAULT_COUNTRY };
  }

  //!----- addressFilter -----//
  //* Matches the member only if they own an address with this id
  private addressFilter(memberId: string, addressId: string) {
    return {
      _id: shapeIntoMongooseObjectId(memberId),
      "memberAddresses._id": shapeIntoMongooseObjectId(addressId),
    };
  }

  //!----- toAddressUpdate -----//
  //* { address: "x" } -> $set "memberAddresses.$.address"; missing fields go to $unset
  private toAddressUpdate(address: AddressInput) {
    const $set: Record<string, string> = {};
    const $unset: Record<string, 1> = {};

    for (const field of ADDRESS_FIELDS) {
      const value = address[field];
      if (value) $set[`memberAddresses.$.${field}`] = value;
      else $unset[`memberAddresses.$.${field}`] = 1;
    }
    return { $set, $unset };
  }

  //!----- toValidAddress -----//
  //* The saved fields with the sent ones on top, checked as one complete address
  private toValidAddress(
    saved: AddressInput,
    input: AddressInput,
  ): AddressInput {
    const address = this.mergeFields(saved, input);

    this.assertCountry(address);
    this.assertAddressLine(address);
    this.assertPostalCode(address);
    this.assertCity(address);
    this.assertMaxLength(address.addressDetail, "Address details", MAX_TEXT);
    this.assertMaxLength(address.region, "Region", MAX_TEXT);
    return address;
  }

  //!----- mergeFields -----//
  //* Trims every text; an empty one is left out, which means: remove the field
  private mergeFields(saved: AddressInput, input: AddressInput): AddressInput {
    const merged: AddressInput = {};
    for (const field of ADDRESS_FIELDS) {
      const value = (input[field] ?? saved[field])?.trim();
      if (value) merged[field] = value;
    }
    return merged;
  }

  //!----- assertSomethingToUpdate -----//
  private assertSomethingToUpdate(input: AddressInput): void {
    if (ADDRESS_FIELDS.every((field) => input[field] === undefined))
      throw new Errors(HttpCode.BAD_REQUEST, NOTHING_TO_UPDATE);
  }

  //!----- assertCountry -----//
  private assertCountry({ country }: AddressInput): void {
    if (!COUNTRY_CODES.includes(country as Country))
      throw new Errors(HttpCode.BAD_REQUEST, COUNTRY_RULE);
  }

  //!----- assertAddressLine -----//
  private assertAddressLine({ address }: AddressInput): void {
    if (!address)
      throw new Errors(HttpCode.BAD_REQUEST, "Address is required.");
    this.assertMaxLength(address, "Address", MAX_ADDRESS);
  }

  //!----- assertPostalCode -----//
  //* KR: exactly 5 digits. Other countries: optional, because some have no postal codes
  private assertPostalCode({ country, postalCode }: AddressInput): void {
    if (country === Country.KR) {
      if (!KOREAN_POSTAL_CODE.test(postalCode ?? ""))
        throw new Errors(HttpCode.BAD_REQUEST, KOREAN_POSTAL_CODE_RULE);
      return;
    }
    if (postalCode && !FOREIGN_POSTAL_CODE.test(postalCode))
      throw new Errors(HttpCode.BAD_REQUEST, FOREIGN_POSTAL_CODE_RULE);
  }

  //!----- assertCity -----//
  //* Required outside KR
  private assertCity({ country, city }: AddressInput): void {
    if (country !== Country.KR && !city)
      throw new Errors(HttpCode.BAD_REQUEST, "City is required.");
    this.assertMaxLength(city, "City", MAX_TEXT);
  }

  //!----- assertMaxLength -----//
  private assertMaxLength(
    value: string | undefined,
    name: string,
    max: number,
  ): void {
    if (value && value.length > max)
      throw new Errors(
        HttpCode.BAD_REQUEST,
        `${name} can be at most ${max} characters.`,
      );
  }
}

export default AddressService;
