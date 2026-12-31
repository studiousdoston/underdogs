import Errors, { HttpCode } from "../Errors.js";
import {
  deletePhotos,
  detectExtension,
  PhotoExtension,
  writePhoto,
} from "./photoFile.js";

//* New photos of a product or a review. In the JSON "new:0" means the first uploaded file, "new:1" the second

const NEW_PHOTO = /^new:(\d+)$/;

interface NewPhoto {
  content: Buffer;
  extension: PhotoExtension;
  name?: string;
}

//* photos: existing paths and "new:0". name: starts the error message, like "Black"
interface PhotoList {
  name?: string;
  photos: string[];
}

//* "new:0" -> the photo or its saved path
type NewPhotos = Map<string, NewPhoto>;
export type NewPhotoPaths = Map<string, string>;

//!----- findNewPhotos -----//
//* The uploaded files that the lists use, all checked. Files that no list uses are ignored
export const findNewPhotos = (
  lists: PhotoList[],
  files: Buffer[],
): NewPhotos => {
  const photos: NewPhotos = new Map();
  for (const { name, photos: references } of lists) {
    for (const reference of references) {
      const index = NEW_PHOTO.exec(reference)?.[1];
      if (index === undefined) continue;
      photos.set(reference, toNewPhoto(files[Number(index)], name));
    }
  }
  return photos;
};

//!----- toNewPhoto -----//
const toNewPhoto = (content?: Buffer, name?: string): NewPhoto => {
  if (!content)
    throw photoError("A new photo is missing. Please add it again.", name);

  const extension = detectExtension(content);
  if (!extension)
    throw photoError("Only JPG, PNG, WebP and AVIF photos are allowed.", name);
  return { content, extension, name };
};

//!----- photoError -----//
//* With a name: "Black: a new photo is missing. ..."
const photoError = (message: string, name?: string): Errors =>
  new Errors(
    HttpCode.BAD_REQUEST,
    name ? `${name}: ${message[0].toLowerCase()}${message.slice(1)}` : message,
  );

//!----- writeNewPhoto -----//
//* A photo that can't be read is found here, so the message gets its name here too
const writeNewPhoto = async (
  folder: string,
  { content, extension, name }: NewPhoto,
): Promise<string> => {
  try {
    return await writePhoto(folder, extension, content);
  } catch (err) {
    throw err instanceof Errors ? photoError(err.message, name) : err;
  }
};

//!----- withNewPhotos -----//
//* Writes the files, one after another: a product can have up to 70, too many to unpack at once.
//* Then does the work with their paths. If anything fails, the files are deleted again.
//* Photos that a save removes are not deleted here: products keep them for old orders
export const withNewPhotos = async <R>(
  folder: string,
  photos: NewPhotos,
  work: (paths: NewPhotoPaths) => Promise<R>,
): Promise<R> => {
  const paths: NewPhotoPaths = new Map();
  try {
    for (const [reference, photo] of photos)
      paths.set(reference, await writeNewPhoto(folder, photo));
    return await work(paths);
  } catch (err) {
    await deletePhotos(folder, paths.values());
    throw err;
  }
};
