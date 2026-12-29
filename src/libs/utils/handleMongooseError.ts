import mongoose from "mongoose";
import Errors, { HttpCode } from "../Errors.js";

export function HandleMongooseError(
  err: mongoose.Error.ValidationError,
): never {
  const details = Object.values(err.errors)
    .map((e) => e.message)
    .join(" | ");
  throw new Errors(HttpCode.BAD_REQUEST, details);
}

//!----- withValidationErrors -----//
//* Awaits a query; a schema ValidationError becomes a 400 via HandleMongooseError
export async function withValidationErrors<R>(query: Promise<R>): Promise<R> {
  try {
    return await query;
  } catch (err) {
    if (err instanceof mongoose.Error.ValidationError) HandleMongooseError(err);
    throw err;
  }
}
