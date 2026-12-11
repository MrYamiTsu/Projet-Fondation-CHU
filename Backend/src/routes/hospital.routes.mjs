import express from 'express';
import multer from 'multer';

import {
  getHospitalById,
  getAllHospitals,
  getHospitalEmplacements,
  addHospital,
  modifyHospital,
  setHospitalActif,
  addHospitalImage,
  deleteHospitalImage,
} from '../controllers/hospital.controller.mjs';
import { verifyToken, requireAdmin, requireAdminSiTous } from '../middlewares/auth.middleware.mjs';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

router.get('/', requireAdminSiTous, getAllHospitals);

router.get('/:id/emplacements', requireAdminSiTous, getHospitalEmplacements);

router.get('/:id', requireAdminSiTous, getHospitalById);

router.post('/', verifyToken, requireAdmin, addHospital);

router.put('/:id', verifyToken, requireAdmin, modifyHospital);

router.patch('/:id/actif', verifyToken, requireAdmin, setHospitalActif);

router.put('/:id/image', verifyToken, requireAdmin, upload.single('image'), addHospitalImage);

router.delete('/:id/image', verifyToken, requireAdmin, deleteHospitalImage);

export default router;