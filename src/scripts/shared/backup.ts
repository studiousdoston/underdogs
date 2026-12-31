import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { T } from "../../libs/types/common.js";
import { getDatabaseName } from "./database.js";
import { ScriptStop } from "./output.js";
import { ProductSource, SOURCES, StoredProduct } from "./products.js";

//* One folder per backup: one file per collection and info.json.
//* Extended JSON with exact types, so ids, dates and numbers come back unchanged
const { EJSON } = mongoose.mongo.BSON;
const BACKUPS_FOLDER = "backups";
const INFO_FILE = "info.json";

//!----- toBackupText -----//
export const toBackupText = (value: unknown): string =>
  EJSON.stringify(value, undefined, 2, { relaxed: false });

//!----- getCollectionFile -----//
const getCollectionFile = (folder: string, source: ProductSource): string =>
  path.join(folder, `${source.model.collection.name}.json`);

//!----- createFolder -----//
const createFolder = (command: string): string => {
  const time = new Date().toISOString().replace(/[:.]/g, "-");
  const folder = path.join(BACKUPS_FOLDER, `${time}_${command}`);
  fs.mkdirSync(folder, { recursive: true });
  return folder;
};

//!----- loadExactDocs -----//
//* promoteValues false keeps the number types of the database
export const loadExactDocs = (
  source: ProductSource,
  session?: mongoose.ClientSession,
): Promise<T[]> =>
  source.model.collection
    .find({}, { session, sort: { _id: 1 }, promoteValues: false })
    .toArray();

//!----- saveBackup -----//
//* info.json is written last: a folder without it is not a complete backup
export const saveBackup = async (command: string): Promise<string> => {
  const folder = createFolder(command);
  for (const source of SOURCES) {
    const docs = await loadExactDocs(source);
    fs.writeFileSync(getCollectionFile(folder, source), toBackupText(docs));
  }
  const info = { database: getDatabaseName(), command, createdAt: new Date() };
  fs.writeFileSync(path.join(folder, INFO_FILE), JSON.stringify(info, null, 2));
  return folder;
};

//!----- readBackupFile -----//
const readBackupFile = (file: string): any => {
  try {
    return EJSON.parse(fs.readFileSync(file, "utf8"), { relaxed: false });
  } catch (err) {
    throw new ScriptStop([`Can't read ${file}: ${(err as Error).message}`]);
  }
};

//!----- stopOnOtherDatabase -----//
const stopOnOtherDatabase = (folder: string): void => {
  const { database } = readBackupFile(path.join(folder, INFO_FILE));
  if (database !== getDatabaseName())
    throw new ScriptStop([`This backup is from another database: ${database}`]);
};

//!----- readBackup -----//
export const readBackup = (folder: string): StoredProduct[] => {
  stopOnOtherDatabase(folder);
  return SOURCES.flatMap((source) => {
    const docs: T[] = readBackupFile(getCollectionFile(folder, source));
    return docs.map((doc) => ({ source, id: String(doc._id), doc }));
  });
};
