import express from 'express';

import {
  login,
  register,
  getUsers,
  updateUserByAdmin,
  resetUserPassword,
  changePassword,
} from '../controllers/auth.controller.mjs';

import {
  validateLogin,
  validateRegister,
  verifyToken,
  requireAdmin,
} from '../middlewares/auth.middleware.mjs';

const router = express.Router();

router.post('/register', validateRegister, register);

router.post('/login', validateLogin, login);

router.post('/change-password', verifyToken, changePassword);

router.get('/users', verifyToken, requireAdmin, getUsers);

router.put('/users/:id', verifyToken, requireAdmin, updateUserByAdmin);

router.post('/users/:id/reset-password', verifyToken, requireAdmin, resetUserPassword);

export default router;