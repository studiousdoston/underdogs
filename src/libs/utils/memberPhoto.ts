import path from "path";
import fs from "fs/promises";
import { v4 } from "uuid";
import { fileURLToPath } from "url";
import Errors, { HttpCode, Message } from "../Errors.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const APP_ROOT = path.join(__dirname, "..", "..");
const PHOTO_FOLDER = "uploads/members";
const PHOTO_DIR = path.join(APP_ROOT, PHOTO_FOLDER);

const JPG_START = Buffer.from([0xff, 0xd8, 0xff]);
const PNG_START = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

//!----- savePhotoFile -----//
//* Writes the photo under a random name; returns the path to store, e.g. "uploads/members/x.jpg"
export const savePhotoFile = async (content: Buffer): Promise<string> => {
  const fileName = v4() + detectExtension(content);
  const storedPath = `${PHOTO_FOLDER}/${fileName}`;

  try {
    await fs.mkdir(PHOTO_DIR, { recursive: true });
    await fs.writeFile(path.join(PHOTO_DIR, fileName), content);
  } catch (err) {
    await deletePhotoFile(storedPath); //* a half-written file must not stay
    throw err;
  }
  return storedPath;
};

//!----- deletePhotoFile -----//
//* Deletes only files directly inside uploads/members. Never throws: a missing file is fine, the rest is logged
export const deletePhotoFile = async (storedPath?: string): Promise<void> => {
  if (!storedPath) return;

  const filePath = path.join(APP_ROOT, storedPath);
  if (path.dirname(filePath) !== PHOTO_DIR) {
    console.log("Photo not deleted, it is outside uploads/members");
    return;
  }

  try {
    await fs.unlink(filePath);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return;
    console.log("ERROR, deletePhotoFile:", err);
  }
};

//!----- detectExtension -----//
//* Decided by the first bytes, never by the file name or the mimetype the browser sent
const detectExtension = (content: Buffer): string => {
  if (startsWith(content, JPG_START)) return ".jpg";
  if (startsWith(content, PNG_START)) return ".png";
  if (isWebp(content)) return ".webp";
  throw new Errors(HttpCode.BAD_REQUEST, Message.PHOTO_WRONG_TYPE);
};

//!----- startsWith -----//
const startsWith = (content: Buffer, start: Buffer): boolean =>
  content.subarray(0, start.length).equals(start);

//!----- isWebp -----//
//* WebP: "RIFF", 4 bytes of file size, then "WEBP"
const isWebp = (content: Buffer): boolean =>
  content.toString("latin1", 0, 4) === "RIFF" &&
  content.toString("latin1", 8, 12) === "WEBP";
