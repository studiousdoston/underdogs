import Errors, { HttpCode, Message } from "../Errors.js";
import { deletePhoto, detectExtension, writePhoto } from "./photoFile.js";

const PHOTO_FOLDER = "uploads/members";

//!----- savePhotoFile -----//
//* Only JPG, PNG and WebP; returns the path to store, e.g. "uploads/members/x.jpg"
export const savePhotoFile = async (content: Buffer): Promise<string> => {
  const extension = detectExtension(content);
  if (!extension || extension === ".avif")
    throw new Errors(HttpCode.BAD_REQUEST, Message.PHOTO_WRONG_TYPE);
  return writePhoto(PHOTO_FOLDER, extension, content);
};

//!----- deletePhotoFile -----//
//* Deletes only files directly inside uploads/members and never throws
export const deletePhotoFile = async (storedPath?: string): Promise<void> => {
  if (storedPath) await deletePhoto(PHOTO_FOLDER, storedPath);
};
