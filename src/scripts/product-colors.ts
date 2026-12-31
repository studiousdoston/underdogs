import { connect, disconnect } from "./product-colors/database.js";
import { printLines, ScriptStop } from "./product-colors/output.js";
import listProducts from "./product-colors/list.js";
import moveProducts from "./product-colors/move.js";
import syncStock from "./product-colors/syncStock.js";
import restoreProducts from "./product-colors/restore.js";

//* npm run colors:list
//* npm run colors:move                          (only prints)
//* npm run colors:move -- --write
//* npm run colors:sync-stock -- --write         (never after the switch to the new format)
//* npm run colors:restore -- <folder> --write

const WRITE_FLAG = "--write";

interface ScriptInput {
  write: boolean;
  folder?: string;
}

//* Every command returns its summary
type Command = (input: ScriptInput) => Promise<string[]>;

const COMMANDS: Record<string, Command> = {
  list: () => listProducts(),
  move: ({ write }) => moveProducts(write),
  "sync-stock": ({ write }) => syncStock(write),
  restore: ({ write, folder }) => restoreProducts(folder, write),
};

//!----- parseInput -----//
//* Unknown options stop the script, so a typing mistake is never ignored
const parseInput = (command: string, args: string[]): ScriptInput => {
  const values = args.filter((arg) => arg !== WRITE_FLAG);
  const folder = command === "restore" ? values.shift() : undefined;
  if (values.length > 0 || folder?.startsWith("-"))
    throw new ScriptStop([`Unknown option: ${values[0] ?? folder}`]);
  return { write: args.includes(WRITE_FLAG), folder };
};

//!----- runCommand -----//
const runCommand = async (name = "", args: string[]): Promise<void> => {
  const command = COMMANDS[name] as Command | undefined;
  if (!command)
    throw new ScriptStop([
      `Unknown command. Use one of: ${Object.keys(COMMANDS).join(", ")}`,
    ]);

  const summary = await command(parseInput(name, args));
  printLines(["", "SUMMARY", ...summary]);
};

//!----- reportError -----//
const reportError = (err: unknown): void => {
  process.exitCode = 1;
  if (err instanceof ScriptStop) {
    printLines(["", "SUMMARY", "Stopped, nothing was changed:", ...err.problems]);
    return;
  }
  console.error(err);
  printLines([
    "",
    "SUMMARY",
    "Failed. The database changes are one transaction: all of them or none.",
    `Run the command again without ${WRITE_FLAG} to see what is left to do.`,
  ]);
};

//!----- run -----//
const run = async (): Promise<void> => {
  const [name, ...args] = process.argv.slice(2);
  try {
    await connect();
    await runCommand(name, args);
  } catch (err) {
    reportError(err);
  } finally {
    await disconnect();
  }
};

run();
