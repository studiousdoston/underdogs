import { ClientSession } from "mongoose";
import { loadExactDocs, readBackup, toBackupText } from "../shared/backup.js";
import { ScriptStop } from "../shared/output.js";
import { Change, Plan, previewOrWrite } from "../shared/plan.js";
import { describeProduct, SOURCES, StoredProduct } from "../shared/products.js";

//!----- loadCurrent -----//
const loadCurrent = async (
  session?: ClientSession,
): Promise<StoredProduct[]> => {
  const products: StoredProduct[] = [];
  for (const source of SOURCES) {
    const docs = await loadExactDocs(source, session);
    products.push(
      ...docs.map((doc) => ({ source, id: String(doc._id), doc })),
    );
  }
  return products;
};

//!----- toChange -----//
//* Puts back the whole product, also when it is gone from the database
const toChange = ({ source, doc }: StoredProduct): Change => ({
  source,
  operation: {
    replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true },
  },
});

//!----- planRestore -----//
const planRestore = async (
  backup: StoredProduct[],
  session?: ClientSession,
): Promise<Plan> => {
  const current = await loadCurrent(session);
  const currentById = new Map(current.map(({ id, doc }) => [id, doc]));
  const backupIds = new Set(backup.map(({ id }) => id));

  const toRestore = backup.filter(
    ({ id, doc }) => toBackupText(doc) !== toBackupText(currentById.get(id)),
  );
  const newer = current.filter(({ id }) => !backupIds.has(id));

  return {
    changes: toRestore.map(toChange),
    details: toRestore.map((product) => `${describeProduct(product)}: put back`),
    summary: [
      `Products to put back: ${toRestore.length}`,
      `Already the same: ${backup.length - toRestore.length}`,
      `Not in the backup, stay as they are: ${newer.length}`,
      ...newer.map((product) => `  ${describeProduct(product)}`),
      "The stars are also from the time of the backup: run npm run reviews:count -- --write after it.",
      "The stock is also from the time of the backup: correct it for orders paid after it.",
    ],
  };
};

//!----- restoreProducts -----//
const restoreProducts = async (
  folder: string | undefined,
  write: boolean,
): Promise<string[]> => {
  if (!folder)
    throw new ScriptStop([
      "Which backup? npm run products:restore -- backups/<folder>",
    ]);

  const backup = readBackup(folder);
  return previewOrWrite("restore", write, (session) =>
    planRestore(backup, session),
  );
};

export default restoreProducts;
