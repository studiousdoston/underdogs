import express from "express";
import cors from "cors";
import path from "path";
import morgan from "morgan";
import session from "express-session";
import cookieParser from "cookie-parser";
import ConnectMongoDBSession from "connect-mongodb-session";
import { fileURLToPath } from "url";

import { MORGAN_FORMAT } from "./libs/config.js";
import type { T } from "./libs/types/common.js";
import adminRouter from "./routes/admin-router.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MongoDBStore = ConnectMongoDBSession(session);
const store = new MongoDBStore({
  uri: String(process.env.MONGO_URL),
  collection: "sessions",
});

//? ENTRANCE
const app = express();
app.use(express.static(path.join(__dirname, "public")));
app.use("/uploads", express.static("./uploads"));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cors({ credentials: true, origin: true }));
app.use(cookieParser()); //! *** A ***
app.use(morgan(MORGAN_FORMAT));

//? SESSION
app.use(
  session({
    secret: String(process.env.SESSION_SECRET || "ewgwegras13552f"),
    cookie: {
      maxAge: 1000 * 3600 * 6, // 6hours
    },
    store: store,
    resave: true,
    saveUninitialized: true,
  }),
);
//* member object available across all
app.use((req, res, next) => {
  const sessionInstance = req.session as T;
  res.locals.member = sessionInstance.member;
  next();
});

app.use((req, res, next) => {
  res.locals.session = req.session;
  next();
});

//? VIEWS
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "ejs");

//? ROUTES
app.use("/admin", adminRouter);

export default app;
