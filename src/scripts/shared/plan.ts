import { AnyBulkWriteOperation, ClientSession } from "mongoose";
import { saveBackup } from "./backup.js";
import { runInTransaction } from "./database.js";
import { printLines, ScriptStop } from "./output.js";
import { ProductSource, SOURCES } from "./products.js";

export interface Change {
  source: ProductSource;
  operation: AnyBulkWriteOperation<any>; //* changes exactly one product
}

//* What a command is going to do. Making a plan only reads, or stops with the problems
export interface Plan {
  changes: Change[];
  details: string[];
  summary: string[];
}

type MakePlan = (session?: ClientSession) => Promise<Plan>;

//!----- writeSource -----//
const writeSource = async (
  source: ProductSource,
  changes: Change[],
  session: ClientSession,
): Promise<void> => {
  const operations = changes
    .filter((change) => change.source === source)
    .map((change) => change.operation);
  if (operations.length === 0) return;

  const result = await source.model.collection.bulkWrite(operations as any, {
    session,
  });
  if (result.matchedCount + result.upsertedCount !== operations.length)
    throw new ScriptStop(["A product changed meanwhile. Please run it again."]);
};

//!----- writeChanges -----//
//* The plan is made again inside the transaction, so an order that was paid
//* meanwhile is never overwritten with an old stock
const writeChanges = (makePlan: MakePlan): Promise<Plan> =>
  runInTransaction(async (session) => {
    const plan = await makePlan(session);
    for (const source of SOURCES)
      await writeSource(source, plan.changes, session);
    return plan;
  });

//!----- previewOrWrite -----//
//* Shared by all commands that write: print the plan, then backup and write only with --write
export const previewOrWrite = async (
  command: string,
  write: boolean,
  makePlan: MakePlan,
): Promise<string[]> => {
  const preview = await makePlan();
  printLines(preview.details);

  if (preview.changes.length === 0)
    return [...preview.summary, "Nothing to write."];
  if (!write)
    return [...preview.summary, "Only a preview. Add -- --write to write it."];

  const folder = await saveBackup(command);
  console.log(`Backup saved: ${folder}`);
  const written = await writeChanges(makePlan);
  return [...written.summary, "Everything was written.", `Backup: ${folder}`];
};
