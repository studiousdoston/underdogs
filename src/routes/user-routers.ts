import { Router } from "express";
import memberController from "../controllers/member.controller.js";
import orderController from "../controllers/order.controller.js";

const userRouter = Router();

//* MEMBER
userRouter.post("/signup", memberController.signup);
userRouter.post("/login", memberController.login);

//* ORDER
userRouter.post(
  "/orders",
  memberController.verifyMember,
  orderController.createOrder,
);

userRouter.get(
  "/mine",
  memberController.verifyMember,
  orderController.getMyOrders,
);
userRouter.get(
  "/:id",
  memberController.verifyMember,
  orderController.getOrderById,
);
userRouter.patch(
  "/:id/cancel",
  memberController.verifyMember,
  orderController.cancelOrder,
);

export default userRouter;
