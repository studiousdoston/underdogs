import cleanProducts from "./products/clean.js";
import restoreProducts from "./products/restore.js";
import { runScript } from "./shared/run.js";

//* npm run products:clean                       (only prints)
//* npm run products:clean -- --write
//* npm run products:restore -- <folder> --write

runScript({
  clean: { run: ({ write }) => cleanProducts(write) },
  restore: {
    run: ({ write, folder }) => restoreProducts(folder, write),
    takesFolder: true,
  },
});
