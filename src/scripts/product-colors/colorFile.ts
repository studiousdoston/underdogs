import fs from "fs";
import path from "path";
import { ProductType } from "../../libs/enums/like.enum.js";
import { ScriptStop } from "../shared/output.js";

//* The file where the colors are filled in by hand
const COLOR_FILE = path.join("src", "scripts", "product-colors.json");

export interface ColorFileEntry {
  id: string;
  type: ProductType;
  name: string;
  image: string | null;
  color: string | null;
}

//!----- isColorFileEntry -----//
const isColorFileEntry = (entry: any): entry is ColorFileEntry =>
  typeof entry?.id === "string" &&
  (entry.color === null || typeof entry.color === "string");

//!----- parseColorFile -----//
const parseColorFile = (text: string): ColorFileEntry[] => {
  try {
    const entries = JSON.parse(text);
    if (Array.isArray(entries) && entries.every(isColorFileEntry))
      return entries;
  } catch (err) {
    throw new ScriptStop([`${COLOR_FILE} is broken: ${(err as Error).message}`]);
  }
  throw new ScriptStop([
    `${COLOR_FILE} is broken: every entry needs an "id" and a "color" (text or null)`,
  ]);
};

//!----- stopOnRepeatedIds -----//
//* Two entries for one product could have different colors
const stopOnRepeatedIds = (entries: ColorFileEntry[]): void => {
  const ids = entries.map((entry) => entry.id);
  const repeated = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (repeated.length > 0)
    throw new ScriptStop([
      `${COLOR_FILE} has more than one entry for: ${repeated.join(", ")}`,
    ]);
};

//!----- readColorFile -----//
//* Empty before the first "list"
export const readColorFile = (): ColorFileEntry[] => {
  if (!fs.existsSync(COLOR_FILE)) return [];
  const entries = parseColorFile(fs.readFileSync(COLOR_FILE, "utf8"));
  stopOnRepeatedIds(entries);
  return entries;
};

//!----- writeColorFile -----//
//* Renamed at the end, so a crash never leaves half a file
export const writeColorFile = (entries: ColorFileEntry[]): string => {
  const temporary = `${COLOR_FILE}.tmp`;
  fs.writeFileSync(temporary, `${JSON.stringify(entries, null, 2)}\n`);
  fs.renameSync(temporary, COLOR_FILE);
  return COLOR_FILE;
};
