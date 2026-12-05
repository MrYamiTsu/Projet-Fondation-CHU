import express from 'express';

import {
  getHospitalById,
  getAllHospitals,
  getHospitalEmplacements,
  addHospital,
  modifyHospital,
} from '../controllers/hospital.controller.mjs';
import { verifyToken, requireAdmin } from '../middlewares/auth.middleware.mjs';

const router = express.Router();

router.get('/', getAllHospitals);

router.get('/:id/emplacements', getHospitalEmplacements);

router.get('/:id', getHospitalById);

router.post('/', verifyToken, requireAdmin, addHospital);

router.put('/:id', verifyToken, requireAdmin, modifyHospital);

export default router;