import { Router } from 'express';
import {
  applyLoan,
  listLoans,
  getLoan,
  repayLoan,
  approveLoan,
} from '../controllers/loan.controller';
import { authMiddleware } from '../middleware/auth.middleware';

export const loanRouter = Router();

loanRouter.use(authMiddleware);

/** POST /api/loans/apply */
loanRouter.post('/apply', applyLoan);

/** GET /api/loans */
loanRouter.get('/', listLoans);

/** GET /api/loans/:id */
loanRouter.get('/:id', getLoan);

/** POST /api/loans/:id/repay */
loanRouter.post('/:id/repay', repayLoan);

/** POST /api/loans/:id/approve */
loanRouter.post('/:id/approve', approveLoan);
