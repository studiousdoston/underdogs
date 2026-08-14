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
