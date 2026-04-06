import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import authRouter from "./auth.js";
import adminRouter from "./admin.js";
import toolsRouter from "./tools.js";
import forumRouter from "./forum.js";
import leaderboardRouter from "./leaderboard.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/admin", adminRouter);
router.use("/tools", toolsRouter);
router.use("/forum", forumRouter);
router.use("/leaderboard", leaderboardRouter);

export default router;
