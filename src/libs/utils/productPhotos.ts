import Errors, { HttpCode } from "../Errors.js";
import { ColorInput } from "../types/product.js";
import {
  deletePhoto,
  detectExtension,
  PhotoExtension,
  writePhoto,
} from "./photoFile.js";
import { formatColor } from "./productFormat.js";

//* New photos of a product. In the JSON "new:0" means the first uploaded file, "new:1" the second

const NEW_PHOTO = /^new:(\d+)$/;

interface NewPhoto {
  content: Buffer;
  extension: PhotoExtension;
}

//* "new:0" -> the photo or its saved path
type NewPhotos = Map<string, NewPhoto>;
export type NewPhotoPaths = Map<string, string>;

//!----- findNewPhotos -----//
//* The uploaded files that the colors use, all checked. Files that no color uses are ignored
export const findNewPhotos = (
  colors: ColorInput[],
  files: Buffer[],
): NewPhotos => {
  const photos: NewPhotos = new Map();
  for (const { color, photos: references } of colors) {
    for (const reference of references) {
      const index = NEW_PHOTO.exec(reference)?.[1];
      if (index === undefined) continue;
      photos.set(reference, toNewPhoto(formatColor(color), files[Number(index)]));
    }
  }
  return photos;
};

//!----- toNewPhoto -----//
const toNewPhoto = (colorName: string, content?: Buffer): NewPhoto => {
  if (!content)
    throw new Errors(
      HttpCode.BAD_REQUEST,
      `${colorName}: a new photo is missing. Please add it again.`,
    );

  const extension = detectExtension(content);
  if (!extension)
    throw new Errors(
      HttpCode.BAD_REQUEST,
      `${colorName}: only JPG, PNG, WebP and AVIF photos are allowed.`,
    );
  return { content, extension };
};

//!----- saveNewPhotos -----//
//* All or nothing: if one can't be written, the others are deleted again
export const saveNewPhotos = async (
  folder: string,
  photos: NewPhotos,
): Promise<NewPhotoPaths> => {
  const paths: NewPhotoPaths = new Map();
  try {
    for (const [reference, { content, extension }] of photos)
      paths.set(reference, await writePhoto(folder, extension, content));
  } catch (err) {
    await deleteNewPhotos(folder, paths);
    throw err;
  }
  return paths;
};

//!----- deleteNewPhotos -----//
//* Only for photos of a save that failed. Photos removed from a product stay, because old orders show them
export const deleteNewPhotos = async (
  folder: string,
  paths: NewPhotoPaths,
): Promise<void> => {
  for (const storedPath of paths.values()) await deletePhoto(folder, storedPath);
};
