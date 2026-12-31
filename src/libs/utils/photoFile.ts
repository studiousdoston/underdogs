import path from "path";
import fs from "fs/promises";
import { v4 } from "uuid";
import { fileURLToPath } from "url";
import { cleanPhoto } from "./cleanPhoto.js";

//* Shared by member, product and review photos: the type of a photo, writing and deleting its file

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const APP_ROOT = path.join(__dirname, "..", "..");

const JPG_START = Buffer.from([0xff, 0xd8, 0xff]);
const PNG_START = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_BRANDS_END = 256;

export type PhotoExtension = ".jpg" | ".png" | ".webp" | ".avif";

//!----- writePhoto -----//
//* The only way to save a photo, so every photo is cleaned first.
//* folder: like "uploads/members". Writes under a random name; returns the path to store, e.g. "uploads/members/x.jpg"
export const writePhoto = async (
  folder: string,
  extension: PhotoExtension,
  content: Buffer,
): Promise<string> => {
  const cleaned = await cleanPhoto(extension, content);
  const storedPath = `${folder}/${v4()}${extension}`;

  try {
    await fs.mkdir(path.join(APP_ROOT, folder), { recursive: true });
    await fs.writeFile(path.join(APP_ROOT, storedPath), cleaned);
  } catch (err) {
    await deletePhoto(folder, storedPath); //* a half-written file must not stay
    throw err;
  }
  return storedPath;
};

//!----- deletePhoto -----//
//* Deletes only files directly inside the folder. Never throws: a missing file is fine, the rest is logged
export const deletePhoto = async (
  folder: string,
  storedPath: string,
): Promise<void> => {
  const filePath = path.join(APP_ROOT, storedPath);
  if (path.dirname(filePath) !== path.join(APP_ROOT, folder)) {
    console.log(`Photo not deleted, it is outside ${folder}`);
    return;
  }

  try {
    await fs.unlink(filePath);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return;
    console.log("ERROR, deletePhoto:", err);
  }
};

//!----- deletePhotos -----//
export const deletePhotos = async (
  folder: string,
  storedPaths: Iterable<string>,
): Promise<void> => {
  for (const storedPath of storedPaths) await deletePhoto(folder, storedPath);
};

//!----- detectExtension -----//
//* Decided by the first bytes, never by the file name or the mimetype the browser sent
export const detectExtension = (
  content: Buffer,
): PhotoExtension | undefined => {
  if (startsWith(content, JPG_START)) return ".jpg";
  if (startsWith(content, PNG_START)) return ".png";
  if (isWebp(content)) return ".webp";
  if (isAvif(content)) return ".avif";
  return undefined;
};

//!----- startsWith -----//
const startsWith = (content: Buffer, start: Buffer): boolean =>
  content.subarray(0, start.length).equals(start);

//!----- isWebp -----//
//* WebP: "RIFF", 4 bytes of file size, then "WEBP"
const isWebp = (content: Buffer): boolean =>
  content.toString("latin1", 0, 4) === "RIFF" &&
  content.toString("latin1", 8, 12) === "WEBP";

//!----- isAvif -----//
//* AVIF: 4 bytes of box size, "ftyp", then names of 4 letters; one of them is "avif" (or "avis", animated)
const isAvif = (content: Buffer): boolean => {
  if (content.toString("latin1", 4, 8) !== "ftyp") return false;
  const end = Math.min(content.readUInt32BE(0), MAX_BRANDS_END);
  return /^(.{4})*avi[fs]/s.test(content.toString("latin1", 8, end));
};
