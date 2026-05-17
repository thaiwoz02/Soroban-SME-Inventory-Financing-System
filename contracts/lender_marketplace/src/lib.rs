#![no_std]

use soroban_sdk::{
    contract, contractimpl, contracttype, contracterror,
    Address, Env, Vec, symbol_short, Symbol,
};

// ─── Storage Keys ────────────────────────────────────────────────────────────

const ADMIN_KEY: Symbol = symbol_short!("ADMIN");
const OPP_COUNT_KEY: Symbol = symbol_short!("OPPCOUNT");
const OPP_IDS_KEY: Symbol = symbol_short!("OPPIDS");

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Opportunity(u64),
}

// ─── Types ───────────────────────────────────────────────────────────────────

/// Status of a marketplace opportunity.
#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub enum OpportunityStatus {
    /// Listed and accepting funding
    Open,
    /// Fully funded
    Funded,
    /// Cancelled by borrower or admin
    Cancelled,
}

/// A lending opportunity listed on the marketplace.
#[contracttype]
#[derive(Clone, Debug)]
pub struct Opportunity {
    pub opportunity_id: u64,
    /// Corresponding loan ID in the LoanManager contract
    pub loan_id: u64,
    pub borrower: Address,
    /// Lender who funded this opportunity (set when funded)
    pub lender: Option<Address>,
    /// Total amount requested in stroops
    pub amount: i128,
    /// Amount funded so far in stroops
    pub funded_amount: i128,
    /// Annual interest rate in basis points
    pub interest_rate_bps: u32,
    /// Unix timestamp when listed
    pub listed_at: u64,
    pub status: OpportunityStatus,
}

// ─── Errors ──────────────────────────────────────────────────────────────────

#[contracterror]
#[derive(Clone, Debug, PartialEq)]
pub enum MarketplaceError {
    Unauthorized = 1,
    OpportunityNotFound = 2,
    InvalidStatus = 3,
    InvalidAmount = 4,
    Overfunded = 5,
    Overflow = 6,
}

// ─── Contract ────────────────────────────────────────────────────────────────

#[contract]
pub struct LenderMarketplace;

#[contractimpl]
impl LenderMarketplace {
    /// Initialize the contract with an admin address.
    pub fn initialize(env: Env, admin: Address) {
        if env.storage().instance().has(&ADMIN_KEY) {
            panic!("already initialized");
        }
        env.storage().instance().set(&ADMIN_KEY, &admin);
        env.storage().instance().set(&OPP_COUNT_KEY, &0_u64);
        let ids: Vec<u64> = Vec::new(&env);
        env.storage().instance().set(&OPP_IDS_KEY, &ids);
    }

    /// List a loan as a funding opportunity on the marketplace.
    pub fn list_opportunity(
        env: Env,
        loan_id: u64,
        borrower: Address,
        amount: i128,
        interest_rate_bps: u32,
    ) -> Result<u64, MarketplaceError> {
        if amount <= 0 {
            return Err(MarketplaceError::InvalidAmount);
        }

        borrower.require_auth();

        let opp_id: u64 = env
            .storage()
            .instance()
            .get(&OPP_COUNT_KEY)
            .unwrap_or(0);
        let next_id = opp_id.checked_add(1).ok_or(MarketplaceError::Overflow)?;

        let opportunity = Opportunity {
            opportunity_id: next_id,
            loan_id,
            borrower,
            lender: None,
            amount,
            funded_amount: 0,
            interest_rate_bps,
            listed_at: env.ledger().timestamp(),
            status: OpportunityStatus::Open,
        };

        env.storage()
            .persistent()
            .set(&DataKey::Opportunity(next_id), &opportunity);
        env.storage()
            .instance()
            .set(&OPP_COUNT_KEY, &next_id);

        // Track IDs for listing
        let mut ids: Vec<u64> = env
            .storage()
            .instance()
            .get(&OPP_IDS_KEY)
            .unwrap_or_else(|| Vec::new(&env));
        ids.push_back(next_id);
        env.storage().instance().set(&OPP_IDS_KEY, &ids);

        Ok(next_id)
    }

    /// Fund an open opportunity. Partial funding is supported.
    pub fn fund_loan(
        env: Env,
        opportunity_id: u64,
        lender: Address,
        amount: i128,
    ) -> Result<(), MarketplaceError> {
        if amount <= 0 {
            return Err(MarketplaceError::InvalidAmount);
        }

        lender.require_auth();

        let mut opp: Opportunity = env
            .storage()
            .persistent()
            .get(&DataKey::Opportunity(opportunity_id))
            .ok_or(MarketplaceError::OpportunityNotFound)?;

        if opp.status != OpportunityStatus::Open {
            return Err(MarketplaceError::InvalidStatus);
        }

        let new_funded = opp
            .funded_amount
            .checked_add(amount)
            .ok_or(MarketplaceError::Overflow)?;

        if new_funded > opp.amount {
            return Err(MarketplaceError::Overfunded);
        }

        opp.funded_amount = new_funded;
        opp.lender = Some(lender);

        if opp.funded_amount >= opp.amount {
            opp.status = OpportunityStatus::Funded;
        }

        env.storage()
            .persistent()
            .set(&DataKey::Opportunity(opportunity_id), &opp);

        Ok(())
    }

    /// Return all open opportunities.
    pub fn get_opportunities(env: Env) -> Vec<Opportunity> {
        let ids: Vec<u64> = env
            .storage()
            .instance()
            .get(&OPP_IDS_KEY)
            .unwrap_or_else(|| Vec::new(&env));

        let mut result: Vec<Opportunity> = Vec::new(&env);

        for id in ids.iter() {
            if let Some(opp) = env
                .storage()
                .persistent()
                .get::<DataKey, Opportunity>(&DataKey::Opportunity(id))
            {
                if opp.status == OpportunityStatus::Open {
                    result.push_back(opp);
                }
            }
        }

        result
    }

    /// Get a single opportunity by ID.
    pub fn get_opportunity(
        env: Env,
        opportunity_id: u64,
    ) -> Result<Opportunity, MarketplaceError> {
        env.storage()
            .persistent()
            .get(&DataKey::Opportunity(opportunity_id))
            .ok_or(MarketplaceError::OpportunityNotFound)
    }
}

// ─── Tests ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::{testutils::Address as _, Env};

    fn setup() -> (Env, Address, LenderMarketplaceClient<'static>) {
        let env = Env::default();
        env.mock_all_auths();
        let contract_id = env.register_contract(None, LenderMarketplace);
        let client = LenderMarketplaceClient::new(&env, &contract_id);
        let admin = Address::generate(&env);
        client.initialize(&admin);
        (env, admin, client)
    }

    #[test]
    fn test_list_and_fund() {
        let (env, _admin, client) = setup();
        let borrower = Address::generate(&env);
        let lender = Address::generate(&env);

        let opp_id = client.list_opportunity(&1_u64, &borrower, &5_000_000, &800);
        assert_eq!(client.get_opportunities().len(), 1);

        client.fund_loan(&opp_id, &lender, &5_000_000);
        let opp = client.get_opportunity(&opp_id);
        assert_eq!(opp.status, OpportunityStatus::Funded);
    }
}
