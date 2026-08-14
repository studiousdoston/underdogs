import { T } from "../libs/types/common.js";
import { Member, MemberInput } from "../libs/types/member.js";
import MemberService from "../models/Member.service.js";

const memberService = new MemberService();
const memberController: T = {
  //!----- signup -----//
  // signup: async (req: Request, res: Response) => {
  //   try {
  //     console.log("signup");
  //     const input: MemberInput = req.body,
  //       result: Member = await memberService.signup(input);
  //     const token = await authService.createToken(result);
  //     res.cookie("accessToken", token, {
  //       maxAge: AUTH_TIMER * 3600 * 1000,
  //       httpOnly: false,
  //     });
  //     res.status(HttpCode.CREATED).json({ member: result, accessToken: token });
  //   } catch (err) {
  //     console.log("ERROR, can't access the signup", err);
  //     if (err instanceof Errors) res.status(err.code).json(err);
  //     else res.status(Errors.standard.code).json(Errors.standard);
  //   }
  // },
};

export default memberController;
