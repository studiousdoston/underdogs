import { Router } from "express";
import memberController from "../controllers/member.controller.js";

const userRouter = Router();

//* MEMBER
userRouter.post("/signup", memberController.signup);
userRouter.post("/login", memberController.login);

export default userRouter;
