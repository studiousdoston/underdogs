import express from "express";
import cors from "cors";
import path from "path";
import morgan from "morgan";
import session from "express-session";
import cookieParser from "cookie-parser";
import MongoStore from "connect-mongo";
import { fileURLToPath } from "url";

import {
  ADMIN_COOKIE,
  MEMBER_COOKIE,
  MORGAN_FORMAT,
  SESSION_COOKIE_OPTIONS,
  TRUSTED_PROXY,
} from "./libs/config.js";
import type { T } from "./libs/types/common.js";
import adminRouter from "./routes/admin-router.js";
import memberRouter from "./routes/member-routers.js";
import productRouter from "./routes/product-routes.js";
import settingRouter from "./routes/setting-router.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const store = MongoStore.create({
  mongoUrl: String(process.env.MONGO_URL),
  collectionName: "sessions",
});
store.on("error", (err) => console.error("Session store error:", err));

//? ENTRANCE
const app = express();
app.set("trust proxy", TRUSTED_PROXY);

//* SESSION AUTHENTICATION
app.use(express.static(path.join(__dirname, "public")));
app.use("/uploads", express.static(path.join(__dirname, "./uploads")));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cors({ credentials: true, origin: true }));
app.use(cookieParser()); //! *** A ***
app.use(morgan(MORGAN_FORMAT));

//? SESSION
// admin session
app.use(
  "/admin",
  session({
    name: ADMIN_COOKIE,
    secret: String(process.env.SESSION_SECRET),
    cookie: { ...SESSION_COOKIE_OPTIONS, maxAge: 1000 * 3600 * 6 },
    store: store,
    resave: false,
    saveUninitialized: false,
  }),
);

//* storefront session
app.use(
  "/member",
  session({
    name: MEMBER_COOKIE,
    secret: String(process.env.SESSION_SECRET),
    cookie: { ...SESSION_COOKIE_OPTIONS, maxAge: 1000 * 3600 * 6 },
    store: store,
    resave: false,
    saveUninitialized: false,
  }),
);

//* member object available across all
app.use((req, res, next) => {
  const sessionInstance = req.session as T | undefined;
  res.locals.member = sessionInstance?.member;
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
app.use("/member", memberRouter);
app.use("/product", productRouter);
app.use("/settings", settingRouter);

export default app;
