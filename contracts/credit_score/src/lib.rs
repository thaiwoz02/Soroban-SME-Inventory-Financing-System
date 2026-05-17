#![no_std]

use soroban_sdk::{
    contract, contractimpl, contracttype, contracterror,
    Address, Env, Vec, symbol_short, Symbol,
};

// ─── Storage Keys ────────────────────────────────────────────────────────────

const ADMIN_KEY: Symbol = symbol_short!("ADMIN");

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Score(Address),
    History(Address),
}

// ─── Types ───────────────────────────────────────────────────────────────────

/// Credit score record for an address.
#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct CreditRecord {
    /// Score from 0–1000 (higher is better)
    pub score: u32,
    /// Total inventory turnover in stroops
    pub total_turnover: i128,
    /// Number of on-time repayments
    pub on_time_repayments: u32,
    /// Number of late or missed repayments
    pub missed_repayments: u32,
    /// Unix timestamp of last update
    pub last_updated: u64,
}

// ─── Errors ──────────────────────────────────────────────────────────────────

#[contracterror]
#[derive(Clone, Debug, PartialEq)]
pub enum CreditError {
    Unauthorized = 1,
    RecordNotFound = 2,
    InvalidScore = 3,
}

// ─── Contract ────────────────────────────────────────────────────────────────

#[contract]
pub struct CreditScore;

#[contractimpl]
impl CreditScore {
    /// Initialize the contract with an admin address.
    pub fn initialize(env: Env, admin: Address) {
        if env.storage().instance().has(&ADMIN_KEY) {
            panic!("already initialized");
        }
        env.storage().instance().set(&ADMIN_KEY, &admin);
    }

    /// Directly set a credit score for an address. Only callable by admin.
    pub fn update_score(env: Env, address: Address, score: u32) -> Result<(), CreditError> {
        if score > 1000 {
            return Err(CreditError::InvalidScore);
        }

        let admin: Address = env.storage().instance().get(&ADMIN_KEY).unwrap();
        admin.require_auth();

        let existing: CreditRecord = env
            .storage()
            .persistent()
            .get(&DataKey::Score(address.clone()))
            .unwrap_or(CreditRecord {
                score: 0,
                total_turnover: 0,
                on_time_repayments: 0,
                missed_repayments: 0,
                last_updated: 0,
            });

        let updated = CreditRecord {
            score,
            last_updated: env.ledger().timestamp(),
            ..existing
        };

        env.storage()
            .persistent()
            .set(&DataKey::Score(address), &updated);

        Ok(())
    }

    /// Get the current credit score for an address. Returns 0 if no record exists.
    pub fn get_score(env: Env, address: Address) -> u32 {
        env.storage()
            .persistent()
            .get::<DataKey, CreditRecord>(&DataKey::Score(address))
            .map(|r| r.score)
            .unwrap_or(0)
    }

    /// Get the full credit record for an address.
    pub fn get_record(env: Env, address: Address) -> Result<CreditRecord, CreditError> {
        env.storage()
            .persistent()
            .get(&DataKey::Score(address))
            .ok_or(CreditError::RecordNotFound)
    }

    /// Calculate and store a credit score based on turnover and repayment history.
    ///
    /// Scoring algorithm:
    /// - Base score: 300
    /// - Turnover component: up to 400 points (logarithmic scale)
    /// - Repayment component: up to 300 points based on on-time ratio
    pub fn calculate_score(
        env: Env,
        address: Address,
        turnover: i128,
        repayment_history: Vec<bool>,
    ) -> Result<u32, CreditError> {
        let admin: Address = env.storage().instance().get(&ADMIN_KEY).unwrap();
        admin.require_auth();

        let base_score: u32 = 300;

        // Turnover component: scale 0–400 based on turnover tiers
        let turnover_score: u32 = if turnover >= 100_000_000_000 {
            400
        } else if turnover >= 10_000_000_000 {
            300
        } else if turnover >= 1_000_000_000 {
            200
        } else if turnover >= 100_000_000 {
            100
        } else {
            0
        };

        // Repayment component: 0–300 based on on-time ratio
        let total_payments = repayment_history.len() as u32;
        let on_time = repayment_history.iter().filter(|&paid| paid).count() as u32;
        let missed = total_payments - on_time;

        let repayment_score: u32 = if total_payments == 0 {
            150 // neutral for new borrowers
        } else {
            let ratio = (on_time * 300) / total_payments;
            ratio
        };

        let final_score = (base_score + turnover_score + repayment_score).min(1000);

        let record = CreditRecord {
            score: final_score,
            total_turnover: turnover,
            on_time_repayments: on_time,
            missed_repayments: missed,
            last_updated: env.ledger().timestamp(),
        };

        env.storage()
            .persistent()
            .set(&DataKey::Score(address), &record);

        Ok(final_score)
    }
}

// ─── Tests ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::{testutils::Address as _, vec, Env};

    fn setup() -> (Env, Address, CreditScoreClient<'static>) {
        let env = Env::default();
        env.mock_all_auths();
        let contract_id = env.register_contract(None, CreditScore);
        let client = CreditScoreClient::new(&env, &contract_id);
        let admin = Address::generate(&env);
        client.initialize(&admin);
        (env, admin, client)
    }

    #[test]
    fn test_calculate_score_perfect_history() {
        let (env, _admin, client) = setup();
        let user = Address::generate(&env);
        let history = vec![&env, true, true, true, true, true];
        let score = client.calculate_score(&user, &10_000_000_000_i128, &history);
        // base(300) + turnover(300) + repayment(300) = 900
        assert_eq!(score, 900);
    }

    #[test]
    fn test_update_and_get_score() {
        let (env, _admin, client) = setup();
        let user = Address::generate(&env);
        client.update_score(&user, &750);
        assert_eq!(client.get_score(&user), 750);
    }
}
