import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { query } from '../config/database';
import { AppError } from '../middleware/error.middleware';
import { Loan } from '../models/loan.model';
import { stellarService } from '../services/stellar.service';

const fundSchema = z.object({
  loan_id: z.string().uuid(),
  amount: z.number().positive(),
});

interface MarketplaceOpportunity {
  loan_id: string;
  borrower_company: string;
  amount: number;
  interest_rate_bps: number;
  duration_days: number;
  on_chain_loan_id: string | null;
  created_at: Date;
}

export async function getOpportunities(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'Unauthenticated');

    const opportunities = await query<MarketplaceOpportunity>(
      `SELECT l.id AS loan_id, u.company_name AS borrower_company,
              l.amount, l.interest_rate_bps, l.duration_days,
              l.on_chain_loan_id, l.created_at
       FROM loans l
       JOIN users u ON u.id = l.borrower_id
       WHERE l.status = 'pending'
         AND l.borrower_id != $1
       ORDER BY l.created_at DESC`,
      [req.user.userId]
    );

    res.json({ opportunities });
  } catch (err) {
    next(err);
  }
}

export async function fundLoan(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'Unauthenticated');

    const body = fundSchema.parse(req.body);

    const [loan] = await query<Loan>(
      'SELECT * FROM loans WHERE id = $1',
      [body.loan_id]
    );

    if (!loan) throw new AppError(404, 'Loan not found');
    if (loan.status !== 'pending') {
      throw new AppError(400, 'Loan is no longer available for funding');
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

export async function getLenderPortfolio(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'Unauthenticated');

    const loans = await query<Loan>(
      `SELECT * FROM loans WHERE lender_id = $1 ORDER BY created_at DESC`,
      [req.user.userId]
    );

    const totalInvested = loans.reduce((sum, l) => sum + l.amount, 0);
    const activeCount = loans.filter((l) => l.status === 'active').length;
    const repaidCount = loans.filter((l) => l.status === 'repaid').length;

    res.json({
      loans,
      summary: {
        total_invested: totalInvested,
        active_loans: activeCount,
        repaid_loans: repaidCount,
      },
    });
  } catch (err) {
    next(err);
  }
}
