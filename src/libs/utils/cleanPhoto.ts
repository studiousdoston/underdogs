import sharp, { Sharp } from "sharp";
import Errors, { HttpCode, Message } from "../Errors.js";
import type { PhotoExtension } from "./photoFile.js";

//* Every new photo goes through here before writePhoto saves it

const MAX_SIDE = 2000;
//* Checked before unpacking: a small file can hold a huge picture. Photos of 50 MP phones still fit
const MAX_PIXELS = 64_000_000;

//* The type stays the same, in a quality that keeps product photos sharp
const SAVE_AS: Record<PhotoExtension, (photo: Sharp) => Sharp> = {
  ".jpg": (photo) => photo.jpeg({ quality: 90, chromaSubsampling: "4:4:4" }),
  ".png": (photo) => photo.png(),
  ".webp": (photo) => photo.webp({ quality: 90, smartSubsample: true }),
  ".avif": (photo) => photo.avif({ quality: 70, effort: 2 }),
};

//!----- cleanPhoto -----//
//* The right way up, at most 2000 px, in normal web colors (sRGB) and without hidden data like GPS:
//* sharp leaves out all of it unless it is asked to keep it. An animated photo becomes its first picture
export const cleanPhoto = async (
  extension: PhotoExtension,
  content: Buffer,
): Promise<Buffer> => {
  const photo = sharp(content, { limitInputPixels: MAX_PIXELS })
    .autoOrient()
    .resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true });

  try {
    return await SAVE_AS[extension](photo).toBuffer();
  } catch (err) {
    console.log("ERROR, cleanPhoto:", err);
    throw new Errors(HttpCode.BAD_REQUEST, Message.PHOTO_UNREADABLE);
  }
};
