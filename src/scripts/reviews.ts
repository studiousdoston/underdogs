import countReviews from "./reviews/count.js";
import { runScript } from "./shared/run.js";

//* npm run reviews:count                       (only prints)
//* npm run reviews:count -- --write

runScript({
  count: { run: ({ write }) => countReviews(write) },
});
