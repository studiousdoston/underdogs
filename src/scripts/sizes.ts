import { runScript } from "./shared/run.js";
import createStartSizes from "./sizes/start.js";

//* npm run sizes:start                         (only prints)
//* npm run sizes:start -- --write

runScript({
  start: { run: ({ write }) => createStartSizes(write) },
});
