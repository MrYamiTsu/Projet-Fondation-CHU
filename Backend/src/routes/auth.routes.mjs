import express from 'express';

import {
  login,
  register,
  getUsers,
  updateUserByAdmin,
  resetUserPassword,
  changePassword,
  inviteUser,
  changeUserRole,
  setUserActif,
} from '../controllers/auth.controller.mjs';

import {
  validateLogin,
  validateRegister,
  validateInvitation,
  verifyToken,
  verifyTokenForPasswordChange,
  requireAdmin,
} from '../middlewares/auth.middleware.mjs';

const router = express.Router();

router.post('/register', validateRegister, register);

router.post('/login', validateLogin, login);

router.post('/change-password', verifyTokenForPasswordChange, changePassword);

router.get('/users', verifyToken, requireAdmin, getUsers);

router.post('/users', verifyToken, requireAdmin, validateInvitation, inviteUser);

router.put('/users/:id', verifyToken, requireAdmin, updateUserByAdmin);

router.patch('/users/:id/role', verifyToken, requireAdmin, changeUserRole);

router.patch('/users/:id/actif', verifyToken, requireAdmin, setUserActif);

router.post('/users/:id/reset-password', verifyToken, requireAdmin, resetUserPassword);

export default router;