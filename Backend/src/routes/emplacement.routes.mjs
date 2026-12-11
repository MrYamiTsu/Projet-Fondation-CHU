import express from "express";
import multer from "multer";
import {
  getPlotByLieu,
  getPlotById,
  getAllPlots,
  addPlot,
  modifyPlot,
  setPlotActif,
  getFacteurs,
  addImageToPlot,
  deleteImageFromPlot,
} from "../controllers/emplacement.controller.mjs";
import {
  validatePlot,
  validatePlotId,
} from "../middlewares/emplacement.middleware.mjs";
import { verifyToken, requireAdmin, requireAdminSiTous } from "../middlewares/auth.middleware.mjs";

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

router.get("/", requireAdminSiTous, getAllPlots);

router.get("/recherche", getPlotByLieu);

router.get("/facteurs", verifyToken, requireAdmin, getFacteurs);

router.get("/:id", requireAdminSiTous, validatePlotId, getPlotById);

router.post("/", verifyToken, requireAdmin, validatePlot, addPlot);

router.put(
  "/:id",
  verifyToken,
  requireAdmin,
  validatePlotId,
  validatePlot,
  modifyPlot,
);

router.patch("/:id/actif", verifyToken, requireAdmin, validatePlotId, setPlotActif);

router.put(
  "/:id/image",
  verifyToken,
  requireAdmin,
  validatePlotId,
  upload.single("image"),
  addImageToPlot,
);

router.delete("/:id/image", verifyToken, requireAdmin, validatePlotId, deleteImageFromPlot);

export default router;
