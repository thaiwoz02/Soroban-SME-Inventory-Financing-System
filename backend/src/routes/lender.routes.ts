import { Router } from 'express';
import {
  getOpportunities,
  fundLoan,
  getLenderPortfolio,
} from '../controllers/lender.controller';
import { authMiddleware } from '../middleware/auth.middleware';

export const lenderRouter = Router();

lenderRouter.use(authMiddleware);

/** GET /api/lender/opportunities */
lenderRouter.get('/opportunities', getOpportunities);

/** POST /api/lender/fund */
lenderRouter.post('/fund', fundLoan);

/** GET /api/lender/portfolio */
lenderRouter.get('/portfolio', getLenderPortfolio);
