import { Router } from "express";
import memberController from "../controllers/member.controller.js";
import orderController from "../controllers/order.controller.js";
import { SessionRequest } from "../libs/types/member.js";
import { HttpCode } from "../libs/Errors.js";

const userRouter = Router();

//* MEMBER
userRouter.post("/signup", memberController.signup);
userRouter.post("/login", memberController.login);
userRouter.get("/me", memberController.verifyMember, (req, res) => {
  res.status(HttpCode.OK).json({ member: (req as SessionRequest).member });
});
userRouter.post(
  "/logout",
  memberController.verifyMember,
  memberController.logout,
);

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
