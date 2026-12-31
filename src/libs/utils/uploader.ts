import path from "path";
import multer from "multer";
import fs from "fs";
import { v4 } from "uuid";
import { fileURLToPath } from "url";
import type { RequestHandler } from "express";
import Errors, { HttpCode, Message } from "../Errors.js";
import { COLORS, MAX_COLOR_IMAGES } from "./productColors.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

//? ➡️➡️ MULTER IMAGE UPLOADER ⬅️⬅️
function getTargetImageStorage(address: any) {
  return multer.diskStorage({
    destination: (req, file, cb) => {
      const dest = path.join(__dirname, "..", "..", "uploads", address);
      console.log("DESTINATION:", dest);
      fs.mkdirSync(dest, { recursive: true });
      cb(null, dest);
    },
    filename: (req, file, cb) => {
      const extension = path.parse(file.originalname).ext;
      const random_name = v4() + extension;
      cb(null, random_name);
    },
  });
}
const makeUploader = (address: string) => {
  const storage = getTargetImageStorage(address);
  return multer({ storage: storage });
};

//? PHOTO UPLOADERS IN MEMORY
//* Kept in memory, so a rejected photo never reaches the disk
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const photoUpload = (files: number) =>
  multer({
    storage: multer.memoryStorage(),
    //* multer already fails when the limit is reached, so + 1 still allows exactly 5 MB
    limits: { fileSize: MAX_PHOTO_BYTES + 1, files },
  });

//!----- toPhotoError -----//
//* Nothing is written to disk here, so every error comes from the request itself: 400
const toPhotoError = (err: unknown, failed: Message): Errors => {
  const tooLarge =
    err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE";
  return new Errors(
    HttpCode.BAD_REQUEST,
    tooLarge ? Message.PHOTO_TOO_LARGE : failed,
  );
};

//!----- withPhotoErrors -----//
//* Answers an upload error as JSON; failed: the message for everything except a too large photo
const withPhotoErrors =
  (receive: RequestHandler, failed: Message): RequestHandler =>
  (req, res, next) => {
    receive(req, res, (err: unknown) => {
      if (!err) return next();

      console.log("ERROR, photo upload:", err);
      const error = toPhotoError(err, failed);
      res.status(error.code).json(error);
    });
  };

//!----- uploadMemberPhoto -----//
//* Must run after verifyMember
export const uploadMemberPhoto = withPhotoErrors(
  photoUpload(1).single("memberImage"),
  Message.PHOTO_UPLOAD_FAILED,
);

//!----- uploadProductPhotos -----//
//* Must run after verifyAdmin. Files in the field "photos", enough for every color
const MAX_PRODUCT_PHOTOS = COLORS.length * MAX_COLOR_IMAGES;
export const uploadProductPhotos = withPhotoErrors(
  photoUpload(MAX_PRODUCT_PHOTOS).array("photos", MAX_PRODUCT_PHOTOS),
  Message.PRODUCT_UPLOAD_FAILED,
);

export default makeUploader;
