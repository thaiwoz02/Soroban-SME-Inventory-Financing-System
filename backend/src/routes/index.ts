import { Router } from 'express';
import { authRouter } from './auth.routes';
import { inventoryRouter } from './inventory.routes';
import { loanRouter } from './loan.routes';
import { creditRouter } from './credit.routes';
import { lenderRouter } from './lender.routes';

export const router = Router();

router.use('/auth', authRouter);
router.use('/inventory', inventoryRouter);
router.use('/loans', loanRouter);
router.use('/credit', creditRouter);
router.use('/lender', lenderRouter);
