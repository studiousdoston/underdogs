import { AnyBulkWriteOperation, ClientSession, Model } from "mongoose";
import { saveBackup } from "./backup.js";
import { runInTransaction } from "./database.js";
import { printLines, ScriptStop } from "./output.js";

export interface Change {
  source: { model: Model<any> };
  operation: AnyBulkWriteOperation<any>; //* changes or adds exactly one document
}

//* What a command is going to do. Making a plan only reads, or stops with the problems
export interface Plan {
  changes: Change[];
  details: string[];
  summary: string[];
}

type MakePlan = (session?: ClientSession) => Promise<Plan>;

//!----- writeModel -----//
const writeModel = async (
  model: Model<any>,
  changes: Change[],
  session: ClientSession,
): Promise<void> => {
  const operations = changes
    .filter((change) => change.source.model === model)
    .map((change) => change.operation);

  const result = await model.collection.bulkWrite(operations as any, {
    session,
  });
  const done =
    result.matchedCount + result.upsertedCount + result.insertedCount;
  if (done !== operations.length)
    throw new ScriptStop(["The data changed meanwhile. Please run it again."]);
};

//!----- writeChanges -----//
//* The plan is made again inside the transaction, so an order that was paid
//* meanwhile is never overwritten with an old stock
const writeChanges = (makePlan: MakePlan): Promise<Plan> =>
  runInTransaction(async (session) => {
    const plan = await makePlan(session);
    const models = new Set(plan.changes.map(({ source }) => source.model));
    for (const model of models)
      await writeModel(model, plan.changes, session);
    return plan;
  });

//!----- previewOrWrite -----//
//* Shared by all commands that write: print the plan, then backup and write only with --write.
//* backup: false only for a command that never changes or removes anything
export const previewOrWrite = async (
  command: string,
  write: boolean,
  makePlan: MakePlan,
  { backup = true } = {},
): Promise<string[]> => {
  const preview = await makePlan();
  printLines(preview.details);

  if (preview.changes.length === 0)
    return [...preview.summary, "Nothing to write."];
  if (!write)
    return [...preview.summary, "Only a preview. Add -- --write to write it."];

  const folder = backup ? await saveBackup(command) : null;
  if (folder) console.log(`Backup saved: ${folder}`);
  const written = await writeChanges(makePlan);
  return [
    ...written.summary,
    "Everything was written.",
    ...(folder ? [`Backup: ${folder}`] : []),
  ];
};
