import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { query } from '../config/database';
import { AppError } from '../middleware/error.middleware';
import { Loan } from '../models/loan.model';
import { stellarService } from '../services/stellar.service';

const applySchema = z.object({
  inventory_item_id: z.string().uuid(),
  amount: z.number().positive(),
  duration_days: z.number().int().min(1).max(365),
  interest_rate_bps: z.number().int().min(0).max(10000),
});

export async function applyLoan(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'Unauthenticated');

    const body = applySchema.parse(req.body);

    // Verify inventory item belongs to user
    const [item] = await query<{ id: string; is_tokenized: boolean }>(
      'SELECT id, is_tokenized FROM inventory_items WHERE id = $1 AND user_id = $2',
      [body.inventory_item_id, req.user.userId]
    );
    if (!item) throw new AppError(404, 'Inventory item not found');
    if (!item.is_tokenized) {
      throw new AppError(400, 'Inventory item must be tokenized before applying for a loan');
    }

    // Submit on-chain
    const { loanId, txHash } = await stellarService.applyLoan(
      req.user.userId,
      body.amount,
      body.duration_days,
      body.interest_rate_bps
    );

    const [loan] = await query<Loan>(
      `INSERT INTO loans
         (borrower_id, inventory_item_id, amount, interest_rate_bps,
          duration_days, status, on_chain_loan_id, apply_tx_hash)
       VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7)
       RETURNING *`,
      [
        req.user.userId,
        body.inventory_item_id,
        body.amount,
        body.interest_rate_bps,
        body.duration_days,
        loanId,
        txHash,
      ]
    );

    res.status(201).json({ loan });
  } catch (err) {
    next(err);
  }
}

export async function listLoans(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'Unauthenticated');

    const loans = await query<Loan>(
      `SELECT * FROM loans
       WHERE borrower_id = $1 OR lender_id = $1
       ORDER BY created_at DESC`,
      [req.user.userId]
    );

    res.json({ loans });
  } catch (err) {
    next(err);
  }
}

export async function getLoan(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'Unauthenticated');

    const [loan] = await query<Loan>(
      `SELECT * FROM loans
       WHERE id = $1 AND (borrower_id = $2 OR lender_id = $2)`,
      [req.params['id'], req.user.userId]
    );

    if (!loan) throw new AppError(404, 'Loan not found');

    res.json({ loan });
  } catch (err) {
    next(err);
  }
}

export async function repayLoan(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'Unauthenticated');

    const [loan] = await query<Loan>(
      'SELECT * FROM loans WHERE id = $1 AND borrower_id = $2',
      [req.params['id'], req.user.userId]
    );

    if (!loan) throw new AppError(404, 'Loan not found');
    if (loan.status !== 'active') {
      throw new AppError(400, 'Only active loans can be repaid');
    }
    if (!loan.on_chain_loan_id) {
      throw new AppError(400, 'Loan has no on-chain ID');
    }

    const txHash = await stellarService.repayLoan(
      req.user.userId,
      loan.on_chain_loan_id
    );

    const [updated] = await query<Loan>(
      `UPDATE loans
       SET status = 'repaid', repay_tx_hash = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [txHash, loan.id]
    );

    res.json({ loan: updated });
  } catch (err) {
    next(err);
  }
}

export async function approveLoan(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'Unauthenticated');

    const [loan] = await query<Loan>(
      'SELECT * FROM loans WHERE id = $1',
      [req.params['id']]
    );

    if (!loan) throw new AppError(404, 'Loan not found');
    if (loan.status !== 'pending') {
      throw new AppError(400, 'Only pending loans can be approved');
    }
    if (!loan.on_chain_loan_id) {
      throw new AppError(400, 'Loan has no on-chain ID');
    }

    await stellarService.approveLoan(req.user.userId, loan.on_chain_loan_id);

    const [updated] = await query<Loan>(
      `UPDATE loans
       SET status = 'active', lender_id = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [req.user.userId, loan.id]
    );

    res.json({ loan: updated });
  } catch (err) {
    next(err);
  }
}
