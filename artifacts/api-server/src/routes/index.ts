import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import userRouter from "./user";
import marketRouter from "./market";
import settingsRouter from "./settings";
import notificationsRouter from "./notifications";
import adminRouter from "./admin";
import announcementsRouter from "./announcements";
import coinsRouter from "./coins";
import walletsRouter from "./wallets";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(userRouter);
router.use(marketRouter);
router.use(settingsRouter);
router.use(notificationsRouter);
router.use(adminRouter);
router.use(announcementsRouter);
router.use(coinsRouter);
router.use(walletsRouter);

export default router;
