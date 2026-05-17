// ─── Auth ─────────────────────────────────────────────────────────────────────

export type UserRole = 'sme' | 'lender' | 'admin';

export interface User {
  id: string;
  email: string;
  company_name: string;
  stellar_public_key: string | null;
  role: UserRole;
  created_at: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

// ─── Inventory ────────────────────────────────────────────────────────────────

export interface InventoryItem {
  id: string;
  user_id: string;
  name: string;
  sku: string;
  description: string | null;
  quantity: number;
  unit_value: number;
  total_value: number;
  token_contract_address: string | null;
  token_balance: number;
  is_tokenized: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateInventoryItemDto {
  name: string;
  sku: string;
  description?: string;
  quantity: number;
  unit_value: number;
}

// ─── Loans ────────────────────────────────────────────────────────────────────

export type LoanStatus = 'pending' | 'active' | 'repaid' | 'liquidated' | 'rejected';

export interface Loan {
  id: string;
  borrower_id: string;
  lender_id: string | null;
  inventory_item_id: string;
  amount: number;
  interest_rate_bps: number;
  duration_days: number;
  status: LoanStatus;
  on_chain_loan_id: string | null;
  apply_tx_hash: string | null;
  repay_tx_hash: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApplyLoanDto {
  inventory_item_id: string;
  amount: number;
  duration_days: number;
  interest_rate_bps: number;
}

// ─── Credit ───────────────────────────────────────────────────────────────────

export interface CreditScore {
  id: string;
  user_id: string;
  score: number;
  total_turnover: number;
  on_time_repayments: number;
  missed_repayments: number;
  last_calculated_at: string;
}

// ─── Marketplace ─────────────────────────────────────────────────────────────

export interface MarketplaceOpportunity {
  loan_id: string;
  borrower_company: string;
  amount: number;
  interest_rate_bps: number;
  duration_days: number;
  on_chain_loan_id: string | null;
  created_at: string;
}

export interface LenderPortfolio {
  loans: Loan[];
  summary: {
    total_invested: number;
    active_loans: number;
    repaid_loans: number;
  };
}
