import { Request, Response, NextFunction } from 'express';
import { query } from '../config/database';
import { AppError } from '../middleware/error.middleware';
import { creditService } from '../services/credit.service';

interface CreditScoreRow {
  id: string;
  user_id: string;
  score: number;
  total_turnover: number;
  on_time_repayments: number;
  missed_repayments: number;
  last_calculated_at: Date;
}

export async function getCreditScore(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'Unauthenticated');

    const [record] = await query<CreditScoreRow>(
      'SELECT * FROM credit_scores WHERE user_id = $1',
      [req.user.userId]
    );

    if (!record) {
      res.json({ score: null, message: 'No credit score yet. Apply for a loan to build your score.' });
      return;
    }

    res.json({ credit_score: record });
  } catch (err) {
    next(err);
  }
}

export async function recalculateCreditScore(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'Unauthenticated');

    const score = await creditService.recalculate(req.user.userId);

    res.json({ score });
  } catch (err) {
    next(err);
  }
}
