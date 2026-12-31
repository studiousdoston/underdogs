import listProducts from "./product-colors/list.js";
import moveProducts from "./product-colors/move.js";
import restoreProducts from "./product-colors/restore.js";
import { runScript } from "./shared/run.js";

//* npm run colors:list
//* npm run colors:move                          (only prints)
//* npm run colors:move -- --write
//* npm run colors:restore -- <folder> --write

runScript({
  list: { run: () => listProducts() },
  move: { run: ({ write }) => moveProducts(write) },
  restore: {
    run: ({ write, folder }) => restoreProducts(folder, write),
    takesFolder: true,
  },
});
