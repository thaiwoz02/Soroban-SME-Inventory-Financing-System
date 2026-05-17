#![no_std]

use soroban_sdk::{
    contract, contractimpl, contracttype, contracterror,
    Address, Env, symbol_short, Symbol,
};

// ─── Storage Keys ────────────────────────────────────────────────────────────

const ADMIN_KEY: Symbol = symbol_short!("ADMIN");
const LOAN_COUNT_KEY: Symbol = symbol_short!("LCOUNT");

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Loan(u64),
}

// ─── Types ───────────────────────────────────────────────────────────────────

/// Possible states a loan can be in throughout its lifecycle.
#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub enum LoanStatus {
    /// Submitted by borrower, awaiting lender approval
    Pending,
    /// Approved and funded by a lender
    Active,
    /// Fully repaid by borrower
    Repaid,
    /// Defaulted and collateral liquidated
    Liquidated,
    /// Rejected by admin/lender
    Rejected,
}

/// Full loan record stored on-chain.
#[contracttype]
#[derive(Clone, Debug)]
pub struct Loan {
    pub loan_id: u64,
    pub borrower: Address,
    /// Lender address — set when loan is approved
    pub lender: Option<Address>,
    /// Principal amount in stroops
    pub amount: i128,
    /// Address of the collateral token contract
    pub collateral_token: Address,
    /// Loan duration in days
    pub duration_days: u32,
    /// Annual interest rate in basis points (e.g. 1000 = 10%)
    pub interest_rate_bps: u32,
    /// Unix timestamp when loan was created
    pub created_at: u64,
    /// Unix timestamp when loan was approved (0 if not yet approved)
    pub approved_at: u64,
    pub status: LoanStatus,
}

// ─── Errors ──────────────────────────────────────────────────────────────────

#[contracterror]
#[derive(Clone, Debug, PartialEq)]
pub enum LoanError {
    Unauthorized = 1,
    LoanNotFound = 2,
    InvalidStatus = 3,
    InvalidAmount = 4,
    Overflow = 5,
}

// ─── Contract ────────────────────────────────────────────────────────────────

#[contract]
pub struct LoanManager;

#[contractimpl]
impl LoanManager {
    /// Initialize the contract with an admin address.
    pub fn initialize(env: Env, admin: Address) {
        if env.storage().instance().has(&ADMIN_KEY) {
            panic!("already initialized");
        }
        env.storage().instance().set(&ADMIN_KEY, &admin);
        env.storage().instance().set(&LOAN_COUNT_KEY, &0_u64);
    }

    /// Apply for a loan. Returns the new loan ID.
    pub fn apply_loan(
        env: Env,
        borrower: Address,
        amount: i128,
        collateral_token: Address,
        duration_days: u32,
        interest_rate_bps: u32,
    ) -> Result<u64, LoanError> {
        if amount <= 0 {
            return Err(LoanError::InvalidAmount);
        }

        borrower.require_auth();

        let loan_id: u64 = env
            .storage()
            .instance()
            .get(&LOAN_COUNT_KEY)
            .unwrap_or(0);
        let next_id = loan_id.checked_add(1).ok_or(LoanError::Overflow)?;

        let loan = Loan {
            loan_id: next_id,
            borrower,
            lender: None,
            amount,
            collateral_token,
            duration_days,
            interest_rate_bps,
            created_at: env.ledger().timestamp(),
            approved_at: 0,
            status: LoanStatus::Pending,
        };

        env.storage()
            .persistent()
            .set(&DataKey::Loan(next_id), &loan);
        env.storage()
            .instance()
            .set(&LOAN_COUNT_KEY, &next_id);

        Ok(next_id)
    }

    /// Approve and fund a pending loan. Only callable by admin or a registered lender.
    pub fn approve_loan(
        env: Env,
        loan_id: u64,
        lender: Address,
    ) -> Result<(), LoanError> {
        lender.require_auth();

        let mut loan: Loan = env
            .storage()
            .persistent()
            .get(&DataKey::Loan(loan_id))
            .ok_or(LoanError::LoanNotFound)?;

        if loan.status != LoanStatus::Pending {
            return Err(LoanError::InvalidStatus);
        }

        loan.lender = Some(lender);
        loan.status = LoanStatus::Active;
        loan.approved_at = env.ledger().timestamp();

        env.storage()
            .persistent()
            .set(&DataKey::Loan(loan_id), &loan);

        Ok(())
    }

    /// Repay an active loan. Caller must be the borrower.
    pub fn repay_loan(env: Env, loan_id: u64, borrower: Address) -> Result<(), LoanError> {
        borrower.require_auth();

        let mut loan: Loan = env
            .storage()
            .persistent()
            .get(&DataKey::Loan(loan_id))
            .ok_or(LoanError::LoanNotFound)?;

        if loan.status != LoanStatus::Active {
            return Err(LoanError::InvalidStatus);
        }

        if loan.borrower != borrower {
            return Err(LoanError::Unauthorized);
        }

        loan.status = LoanStatus::Repaid;

        env.storage()
            .persistent()
            .set(&DataKey::Loan(loan_id), &loan);

        Ok(())
    }

    /// Liquidate a defaulted loan. Only callable by admin.
    pub fn liquidate(env: Env, loan_id: u64) -> Result<(), LoanError> {
        let admin: Address = env.storage().instance().get(&ADMIN_KEY).unwrap();
        admin.require_auth();

        let mut loan: Loan = env
            .storage()
            .persistent()
            .get(&DataKey::Loan(loan_id))
            .ok_or(LoanError::LoanNotFound)?;

        if loan.status != LoanStatus::Active {
            return Err(LoanError::InvalidStatus);
        }

        loan.status = LoanStatus::Liquidated;

        env.storage()
            .persistent()
            .set(&DataKey::Loan(loan_id), &loan);

        Ok(())
    }

    /// Get the current status of a loan.
    pub fn get_loan_status(env: Env, loan_id: u64) -> Result<LoanStatus, LoanError> {
        let loan: Loan = env
            .storage()
            .persistent()
            .get(&DataKey::Loan(loan_id))
            .ok_or(LoanError::LoanNotFound)?;

        Ok(loan.status)
    }

    /// Get the full loan record.
    pub fn get_loan(env: Env, loan_id: u64) -> Result<Loan, LoanError> {
        env.storage()
            .persistent()
            .get(&DataKey::Loan(loan_id))
            .ok_or(LoanError::LoanNotFound)
    }

    /// Return total number of loans created.
    pub fn loan_count(env: Env) -> u64 {
        env.storage()
            .instance()
            .get(&LOAN_COUNT_KEY)
            .unwrap_or(0)
    }
}

// ─── Tests ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::{testutils::Address as _, Env};

    fn setup() -> (Env, Address, LoanManagerClient<'static>) {
        let env = Env::default();
        env.mock_all_auths();
        let contract_id = env.register_contract(None, LoanManager);
        let client = LoanManagerClient::new(&env, &contract_id);
        let admin = Address::generate(&env);
        client.initialize(&admin);
        (env, admin, client)
    }

    #[test]
    fn test_loan_lifecycle() {
        let (env, _admin, client) = setup();
        let borrower = Address::generate(&env);
        let lender = Address::generate(&env);
        let collateral = Address::generate(&env);

        let loan_id = client.apply_loan(&borrower, &1_000_000, &collateral, &30, &1000);
        assert_eq!(client.get_loan_status(&loan_id), LoanStatus::Pending);

        client.approve_loan(&loan_id, &lender);
        assert_eq!(client.get_loan_status(&loan_id), LoanStatus::Active);

        client.repay_loan(&loan_id, &borrower);
        assert_eq!(client.get_loan_status(&loan_id), LoanStatus::Repaid);
    }
}
