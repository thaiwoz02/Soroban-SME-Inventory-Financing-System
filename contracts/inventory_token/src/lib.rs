#![no_std]

use soroban_sdk::{
    contract, contractimpl, contracttype, contracterror,
    Address, Env, String, Vec, symbol_short, Symbol,
};

// ─── Storage Keys ────────────────────────────────────────────────────────────

const ADMIN_KEY: Symbol = symbol_short!("ADMIN");

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Balance(Address),
    Metadata(Address),
    TotalSupply,
}

// ─── Types ───────────────────────────────────────────────────────────────────

/// Metadata associated with a tokenized inventory batch.
#[contracttype]
#[derive(Clone, Debug, PartialEq)]
pub struct TokenMetadata {
    /// Human-readable name of the inventory item
    pub name: String,
    /// SKU or product code
    pub sku: String,
    /// Appraised value in stroops (1 XLM = 10_000_000 stroops)
    pub appraised_value: i128,
    /// Unix timestamp of when the token was minted
    pub minted_at: u64,
}

// ─── Errors ──────────────────────────────────────────────────────────────────

#[contracterror]
#[derive(Clone, Debug, PartialEq)]
pub enum TokenError {
    /// Caller is not authorized to perform this action
    Unauthorized = 1,
    /// Insufficient balance for the requested operation
    InsufficientBalance = 2,
    /// Amount must be greater than zero
    InvalidAmount = 3,
    /// Metadata not found for the given address
    MetadataNotFound = 4,
    /// Arithmetic overflow
    Overflow = 5,
}

// ─── Contract ────────────────────────────────────────────────────────────────

#[contract]
pub struct InventoryToken;

#[contractimpl]
impl InventoryToken {
    /// Initialize the contract with an admin address.
    pub fn initialize(env: Env, admin: Address) {
        if env.storage().instance().has(&ADMIN_KEY) {
            panic!("already initialized");
        }
        env.storage().instance().set(&ADMIN_KEY, &admin);
        env.storage().instance().set(&DataKey::TotalSupply, &0_i128);
    }

    /// Mint `amount` tokens to `to` with associated `metadata`.
    /// Only callable by the admin.
    pub fn mint(
        env: Env,
        to: Address,
        amount: i128,
        metadata: TokenMetadata,
    ) -> Result<(), TokenError> {
        if amount <= 0 {
            return Err(TokenError::InvalidAmount);
        }

        let admin: Address = env.storage().instance().get(&ADMIN_KEY).unwrap();
        admin.require_auth();

        // Update balance
        let current_balance = Self::get_balance(env.clone(), to.clone());
        let new_balance = current_balance
            .checked_add(amount)
            .ok_or(TokenError::Overflow)?;
        env.storage().persistent().set(&DataKey::Balance(to.clone()), &new_balance);

        // Store metadata
        env.storage().persistent().set(&DataKey::Metadata(to.clone()), &metadata);

        // Update total supply
        let supply: i128 = env
            .storage()
            .instance()
            .get(&DataKey::TotalSupply)
            .unwrap_or(0);
        let new_supply = supply.checked_add(amount).ok_or(TokenError::Overflow)?;
        env.storage().instance().set(&DataKey::TotalSupply, &new_supply);

        Ok(())
    }

    /// Burn `amount` tokens from `from`.
    /// Caller must be `from` or the admin.
    pub fn burn(env: Env, from: Address, amount: i128) -> Result<(), TokenError> {
        if amount <= 0 {
            return Err(TokenError::InvalidAmount);
        }

        from.require_auth();

        let current_balance = Self::get_balance(env.clone(), from.clone());
        if current_balance < amount {
            return Err(TokenError::InsufficientBalance);
        }

        let new_balance = current_balance - amount;
        env.storage().persistent().set(&DataKey::Balance(from.clone()), &new_balance);

        // Update total supply
        let supply: i128 = env
            .storage()
            .instance()
            .get(&DataKey::TotalSupply)
            .unwrap_or(0);
        env.storage()
            .instance()
            .set(&DataKey::TotalSupply, &(supply - amount));

        Ok(())
    }

    /// Transfer `amount` tokens from `from` to `to`.
    pub fn transfer(
        env: Env,
        from: Address,
        to: Address,
        amount: i128,
    ) -> Result<(), TokenError> {
        if amount <= 0 {
            return Err(TokenError::InvalidAmount);
        }

        from.require_auth();

        let from_balance = Self::get_balance(env.clone(), from.clone());
        if from_balance < amount {
            return Err(TokenError::InsufficientBalance);
        }

        let to_balance = Self::get_balance(env.clone(), to.clone());

        env.storage()
            .persistent()
            .set(&DataKey::Balance(from.clone()), &(from_balance - amount));
        env.storage()
            .persistent()
            .set(&DataKey::Balance(to.clone()), &(to_balance + amount));

        Ok(())
    }

    /// Return the token balance of `owner`.
    pub fn get_balance(env: Env, owner: Address) -> i128 {
        env.storage()
            .persistent()
            .get(&DataKey::Balance(owner))
            .unwrap_or(0)
    }

    /// Return the metadata associated with `owner`'s tokens.
    pub fn get_metadata(env: Env, owner: Address) -> Result<TokenMetadata, TokenError> {
        env.storage()
            .persistent()
            .get(&DataKey::Metadata(owner))
            .ok_or(TokenError::MetadataNotFound)
    }

    /// Return the total token supply.
    pub fn total_supply(env: Env) -> i128 {
        env.storage()
            .instance()
            .get(&DataKey::TotalSupply)
            .unwrap_or(0)
    }
}

// ─── Tests ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::{testutils::Address as _, Env};

    fn setup() -> (Env, Address, InventoryTokenClient<'static>) {
        let env = Env::default();
        env.mock_all_auths();
        let contract_id = env.register_contract(None, InventoryToken);
        let client = InventoryTokenClient::new(&env, &contract_id);
        let admin = Address::generate(&env);
        client.initialize(&admin);
        (env, admin, client)
    }

    #[test]
    fn test_mint_and_balance() {
        let (env, _admin, client) = setup();
        let user = Address::generate(&env);
        let metadata = TokenMetadata {
            name: String::from_str(&env, "Widget A"),
            sku: String::from_str(&env, "SKU-001"),
            appraised_value: 1_000_000,
            minted_at: 0,
        };
        client.mint(&user, &100, &metadata);
        assert_eq!(client.get_balance(&user), 100);
    }

    #[test]
    fn test_transfer() {
        let (env, _admin, client) = setup();
        let alice = Address::generate(&env);
        let bob = Address::generate(&env);
        let metadata = TokenMetadata {
            name: String::from_str(&env, "Widget B"),
            sku: String::from_str(&env, "SKU-002"),
            appraised_value: 500_000,
            minted_at: 0,
        };
        client.mint(&alice, &200, &metadata);
        client.transfer(&alice, &bob, &50);
        assert_eq!(client.get_balance(&alice), 150);
        assert_eq!(client.get_balance(&bob), 50);
    }
}
