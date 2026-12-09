import { Router } from "express";
import * as pinController from "../controllers/pin.controller.mjs";
import { verifyToken, requireAdmin  } from "../middlewares/auth.middleware.mjs";

const router = Router();

router.post("/", verifyToken, requireAdmin, pinController.createPin);
router.post("/pins", verifyToken, requireAdmin, pinController.createPin);

router.delete("/:id", verifyToken, requireAdmin, pinController.deletePin);
router.delete("/pins/:id", verifyToken, requireAdmin, pinController.deletePin);

export default router;
