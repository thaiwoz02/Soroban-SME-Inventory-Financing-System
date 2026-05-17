import { query } from '../config/database';

interface LoanRecord {
  status: string;
  amount: number;
}

interface InventoryRecord {
  total_value: number;
}

interface CreditScoreRow {
  id: string;
  user_id: string;
  score: number;
}

/**
 * Credit scoring service.
 *
 * Calculates a credit score (0–1000) based on:
 * - Inventory turnover (total value of tokenized inventory)
 * - Loan repayment history (on-time vs missed)
 * - Number of active loans
 */
class CreditService {
  /**
   * Recalculate and persist the credit score for a user.
   * Returns the new score.
   */
  async recalculate(userId: string): Promise<number> {
    const loans = await query<LoanRecord>(
      'SELECT status, amount FROM loans WHERE borrower_id = $1',
      [userId]
    );

    const inventory = await query<InventoryRecord>(
      'SELECT total_value FROM inventory_items WHERE user_id = $1 AND is_tokenized = true',
      [userId]
    );

    const totalTurnover = inventory.reduce((sum, i) => sum + i.total_value, 0);
    const repaidLoans = loans.filter((l) => l.status === 'repaid').length;
    const liquidatedLoans = loans.filter((l) => l.status === 'liquidated').length;
    const totalLoans = loans.length;

    const score = this.computeScore(totalTurnover, repaidLoans, liquidatedLoans, totalLoans);

    // Upsert credit score record
    await query(
      `INSERT INTO credit_scores
         (user_id, score, total_turnover, on_time_repayments, missed_repayments, last_calculated_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (user_id) DO UPDATE
         SET score = EXCLUDED.score,
             total_turnover = EXCLUDED.total_turnover,
             on_time_repayments = EXCLUDED.on_time_repayments,
             missed_repayments = EXCLUDED.missed_repayments,
             last_calculated_at = NOW()`,
      [userId, score, totalTurnover, repaidLoans, liquidatedLoans]
    );

    return score;
  }

  /**
   * Pure scoring function — easy to unit test.
   *
   * Algorithm:
   * - Base: 300
   * - Turnover: 0–400 (tiered)
   * - Repayment ratio: 0–300
   */
  computeScore(
    totalTurnover: number,
    onTimeRepayments: number,
    missedRepayments: number,
    totalLoans: number
  ): number {
    const base = 300;

    // Turnover tiers (USD cents)
    let turnoverScore = 0;
    if (totalTurnover >= 10_000_000_00) {
      turnoverScore = 400;
    } else if (totalTurnover >= 1_000_000_00) {
      turnoverScore = 300;
    } else if (totalTurnover >= 100_000_00) {
      turnoverScore = 200;
    } else if (totalTurnover >= 10_000_00) {
      turnoverScore = 100;
    }

    // Repayment ratio
    let repaymentScore = 150; // neutral for new borrowers
    if (totalLoans > 0) {
      repaymentScore = Math.round((onTimeRepayments / totalLoans) * 300);
    }

    return Math.min(base + turnoverScore + repaymentScore, 1000);
  }
}

export const creditService = new CreditService();
