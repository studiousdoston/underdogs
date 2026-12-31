//* A problem the user has to solve first; thrown only when nothing was changed
export class ScriptStop extends Error {
  public problems: string[];

  constructor(problems: string[]) {
    super(problems.join("\n"));
    this.problems = problems;
  }
}

//!----- stopOnProblems -----//
export const stopOnProblems = (problems: string[]): void => {
  if (problems.length > 0) throw new ScriptStop(problems);
};

//!----- printLines -----//
export const printLines = (lines: string[]): void =>
  lines.forEach((line) => console.log(line));
