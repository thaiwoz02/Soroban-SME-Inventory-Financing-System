-- ─────────────────────────────────────────────────────────────────────────────
-- 001_initial_schema.sql
-- Initial database schema for the Soroban SME Inventory Financing System
-- ─────────────────────────────────────────────────────────────────────────────

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── USERS ───────────────────────────────────────────────────────────────────

CREATE TYPE user_role AS ENUM ('sme', 'lender', 'admin');

CREATE TABLE IF NOT EXISTS users (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email               VARCHAR(320) NOT NULL,
    password_hash       TEXT NOT NULL,
    company_name        VARCHAR(200) NOT NULL,
    stellar_public_key  VARCHAR(56),
    role                user_role NOT NULL DEFAULT 'sme',
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT users_email_unique UNIQUE (email),
    CONSTRAINT users_stellar_key_unique UNIQUE (stellar_public_key),
    CONSTRAINT users_email_format CHECK (email ~* '^[^@]+@[^@]+\.[^@]+$')
);

CREATE INDEX idx_users_email ON users (email);
CREATE INDEX idx_users_role  ON users (role);

-- ─── INVENTORY ITEMS ─────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS inventory_items (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                 UUID NOT NULL,
    name                    VARCHAR(200) NOT NULL,
    sku                     VARCHAR(100) NOT NULL,
    description             TEXT,
    quantity                INTEGER NOT NULL DEFAULT 0,
    unit_value              NUMERIC(18, 2) NOT NULL DEFAULT 0,
    total_value             NUMERIC(18, 2) NOT NULL DEFAULT 0,
    token_contract_address  VARCHAR(56),
    token_balance           BIGINT NOT NULL DEFAULT 0,
    is_tokenized            BOOLEAN NOT NULL DEFAULT FALSE,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT inventory_items_user_fk
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT inventory_items_quantity_positive
        CHECK (quantity >= 0),
    CONSTRAINT inventory_items_unit_value_positive
        CHECK (unit_value >= 0)
);

CREATE INDEX idx_inventory_user_id     ON inventory_items (user_id);
CREATE INDEX idx_inventory_sku         ON inventory_items (sku);
CREATE INDEX idx_inventory_tokenized   ON inventory_items (is_tokenized);

-- ─── LOANS ───────────────────────────────────────────────────────────────────

CREATE TYPE loan_status AS ENUM ('pending', 'active', 'repaid', 'liquidated', 'rejected');

CREATE TABLE IF NOT EXISTS loans (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    borrower_id         UUID NOT NULL,
    lender_id           UUID,
    inventory_item_id   UUID NOT NULL,
    amount              NUMERIC(18, 2) NOT NULL,
    interest_rate_bps   INTEGER NOT NULL DEFAULT 0,
    duration_days       INTEGER NOT NULL,
    status              loan_status NOT NULL DEFAULT 'pending',
    on_chain_loan_id    VARCHAR(64),
    apply_tx_hash       VARCHAR(64),
    repay_tx_hash       VARCHAR(64),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT loans_borrower_fk
        FOREIGN KEY (borrower_id) REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT loans_lender_fk
        FOREIGN KEY (lender_id) REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT loans_inventory_fk
        FOREIGN KEY (inventory_item_id) REFERENCES inventory_items (id) ON DELETE RESTRICT,
    CONSTRAINT loans_amount_positive
        CHECK (amount > 0),
    CONSTRAINT loans_duration_positive
        CHECK (duration_days > 0),
    CONSTRAINT loans_interest_rate_range
        CHECK (interest_rate_bps >= 0 AND interest_rate_bps <= 10000),
    CONSTRAINT loans_borrower_not_lender
        CHECK (borrower_id != lender_id)
);

CREATE INDEX idx_loans_borrower_id       ON loans (borrower_id);
CREATE INDEX idx_loans_lender_id         ON loans (lender_id);
CREATE INDEX idx_loans_status            ON loans (status);
CREATE INDEX idx_loans_inventory_item_id ON loans (inventory_item_id);
CREATE INDEX idx_loans_on_chain_id       ON loans (on_chain_loan_id);

-- ─── CREDIT SCORES ───────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS credit_scores (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID NOT NULL,
    score               INTEGER NOT NULL DEFAULT 0,
    total_turnover      NUMERIC(18, 2) NOT NULL DEFAULT 0,
    on_time_repayments  INTEGER NOT NULL DEFAULT 0,
    missed_repayments   INTEGER NOT NULL DEFAULT 0,
    last_calculated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT credit_scores_user_fk
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT credit_scores_user_unique
        UNIQUE (user_id),
    CONSTRAINT credit_scores_score_range
        CHECK (score >= 0 AND score <= 1000),
    CONSTRAINT credit_scores_repayments_positive
        CHECK (on_time_repayments >= 0 AND missed_repayments >= 0)
);

CREATE INDEX idx_credit_scores_user_id ON credit_scores (user_id);
CREATE INDEX idx_credit_scores_score   ON credit_scores (score);

-- ─── UPDATED_AT TRIGGER ──────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER inventory_items_updated_at
    BEFORE UPDATE ON inventory_items
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER loans_updated_at
    BEFORE UPDATE ON loans
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
