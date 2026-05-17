import { Router } from 'express';
import { register, login, getMe } from '../controllers/auth.controller';
import { authMiddleware } from '../middleware/auth.middleware';

export const authRouter = Router();

/** POST /api/auth/register */
authRouter.post('/register', register);

/** POST /api/auth/login */
authRouter.post('/login', login);

/** GET /api/auth/me */
authRouter.get('/me', authMiddleware, getMe);
