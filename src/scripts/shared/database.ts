import mongoose, { ClientSession } from "mongoose";
import { ScriptStop } from "./output.js";

//!----- connect -----//
//* Without autoCreate and autoIndex Mongoose would create missing collections and
//* indexes on connecting, so even a preview would write
export const connect = async (): Promise<void> => {
  const url = process.env.MONGO_URL;
  if (!url) throw new ScriptStop(["MONGO_URL is missing in .env"]);

  await mongoose.connect(url, { autoCreate: false, autoIndex: false });
  console.log(`Database: ${getDatabaseName()}`);
};

//!----- disconnect -----//
export const disconnect = (): Promise<void> => mongoose.disconnect();

//!----- getDatabaseName -----//
export const getDatabaseName = (): string => mongoose.connection.name;

//!----- runInTransaction -----//
//* The work can run more than once: MongoDB retries it after a conflict
export const runInTransaction = <R>(
  work: (session: ClientSession) => Promise<R>,
): Promise<R> => mongoose.connection.transaction(work) as Promise<R>;
