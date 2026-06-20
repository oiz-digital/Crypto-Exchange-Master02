import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import authRouter from "./auth.js";
import userRouter from "./user.js";
import marketRouter from "./market.js";
import settingsRouter from "./settings.js";
import notificationsRouter from "./notifications.js";
import adminRouter from "./admin.js";
import announcementsRouter from "./announcements.js";
import coinsRouter from "./coins.js";
import walletsRouter from "./wallets.js";
import queueRouter from "./queue.js";
import ordersRouter from "./orders.js";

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
router.use(queueRouter);
router.use(ordersRouter);

export default router;
