export type LoanStatus =
  | 'pending'
  | 'active'
  | 'repaid'
  | 'liquidated'
  | 'rejected';

export interface Loan {
  id: string;
  borrower_id: string;
  lender_id: string | null;
  inventory_item_id: string;
  /** Principal amount in USD cents */
  amount: number;
  /** Annual interest rate in basis points (e.g. 1000 = 10%) */
  interest_rate_bps: number;
  duration_days: number;
  status: LoanStatus;
  /** On-chain loan ID from LoanManager contract */
  on_chain_loan_id: string | null;
  /** On-chain transaction hash for the apply_loan call */
  apply_tx_hash: string | null;
  /** On-chain transaction hash for the repay_loan call */
  repay_tx_hash: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface ApplyLoanDto {
  inventory_item_id: string;
  amount: number;
  duration_days: number;
  interest_rate_bps: number;
}

export interface RepayLoanDto {
  loan_id: string;
}
