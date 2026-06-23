import express from 'express';
import { login, register } from '../controllers/authController.js';

const router = express.Router();

/**
 * POST /api/auth/login
 * Autenticar usuario
 */
router.post('/login', login);

/**
 * POST /api/auth/register
 * Registrar nuevo usuario
 */
router.post('/register', register);

export default router;
