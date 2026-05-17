import { Router } from 'express';
import {
  getCreditScore,
  recalculateCreditScore,
} from '../controllers/credit.controller';
import { authMiddleware } from '../middleware/auth.middleware';

export const creditRouter = Router();

creditRouter.use(authMiddleware);

/** GET /api/credit/score */
creditRouter.get('/score', getCreditScore);

/** POST /api/credit/recalculate */
creditRouter.post('/recalculate', recalculateCreditScore);
