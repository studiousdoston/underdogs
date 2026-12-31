import { connect, disconnect } from "./database.js";
import { printLines, ScriptStop } from "./output.js";

//* Start of every product script: options, database, summary and errors

const WRITE_FLAG = "--write";

interface ScriptInput {
  write: boolean;
  folder?: string;
}

//* run returns the summary. takesFolder: the first value after the command is a folder
interface Command {
  run: (input: ScriptInput) => Promise<string[]>;
  takesFolder?: boolean;
}
type Commands = Record<string, Command>;

//!----- parseInput -----//
//* Unknown options stop the script, so a typing mistake is never ignored
const parseInput = (args: string[], takesFolder = false): ScriptInput => {
  const values = args.filter((arg) => arg !== WRITE_FLAG);
  const folder = takesFolder ? values.shift() : undefined;
  if (values.length > 0 || folder?.startsWith("-"))
    throw new ScriptStop([`Unknown option: ${values[0] ?? folder}`]);
  return { write: args.includes(WRITE_FLAG), folder };
};

//!----- runCommand -----//
const runCommand = async (
  commands: Commands,
  name = "",
  args: string[],
): Promise<void> => {
  const command = commands[name] as Command | undefined;
  if (!command)
    throw new ScriptStop([
      `Unknown command. Use one of: ${Object.keys(commands).join(", ")}`,
    ]);

  const summary = await command.run(parseInput(args, command.takesFolder));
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

//!----- runScript -----//
//* The first word after the script name is the command
export const runScript = async (commands: Commands): Promise<void> => {
  const [name, ...args] = process.argv.slice(2);
  try {
    await connect();
    await runCommand(commands, name, args);
  } catch (err) {
    reportError(err);
  } finally {
    await disconnect();
  }
};
