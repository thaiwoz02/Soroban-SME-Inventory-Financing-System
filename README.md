# Soroban SME Inventory Financing System

A blockchain-based SME financing platform built on Stellar/Soroban that enables small and medium enterprises to tokenize inventory as collateral and access decentralized financing from a lender marketplace.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                        CLIENT LAYER                                  │
│                   Next.js 14 (App Router)                           │
│   Dashboard │ Inventory │ Loans │ Credit Score │ Marketplace        │
└─────────────────────────┬───────────────────────────────────────────┘
                          │ HTTP/REST
┌─────────────────────────▼───────────────────────────────────────────┐
│                        API LAYER                                     │
│                   Node.js / Express / TypeScript                    │
│   Auth │ Inventory │ Loans │ Credit │ Lender Routes                 │
│                    JWT Middleware                                    │
└──────────┬──────────────────────────────┬───────────────────────────┘
           │ SQL                          │ Soroban RPC
┌──────────▼──────────┐       ┌───────────▼───────────────────────────┐
│   PostgreSQL DB     │       │        STELLAR / SOROBAN              │
│  users              │       │  ┌─────────────────────────────────┐  │
│  inventory_items    │       │  │  InventoryToken Contract        │  │
│  loans              │       │  │  mint │ burn │ transfer         │  │
│  credit_scores      │       │  ├─────────────────────────────────┤  │
└─────────────────────┘       │  │  LoanManager Contract           │  │
                              │  │  apply │ approve │ repay        │  │
                              │  ├─────────────────────────────────┤  │
                              │  │  CreditScore Contract           │  │
                              │  │  update │ get │ calculate       │  │
                              │  ├─────────────────────────────────┤  │
                              │  │  LenderMarketplace Contract     │  │
                              │  │  list │ fund │ opportunities    │  │
                              │  └─────────────────────────────────┘  │
                              └───────────────────────────────────────┘
```

---

## Project Structure

```
soroban-sme-financing/
├── contracts/                  # Rust/Soroban smart contracts
│   ├── Cargo.toml              # Workspace manifest
│   ├── inventory_token/        # ERC-20-like inventory tokenization
│   ├── loan_manager/           # Loan lifecycle management
│   ├── credit_score/           # On-chain credit scoring
│   └── lender_marketplace/     # P2P lending marketplace
├── backend/                    # Node.js/Express REST API
│   ├── src/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── services/
│   │   └── config/
│   └── db/migrations/
├── frontend/                   # Next.js 14 App Router
│   ├── app/
│   ├── components/
│   ├── lib/
│   ├── store/
│   └── types/
├── docker-compose.yml
└── .env.example
```

---

## Prerequisites

- [Rust](https://rustup.rs/) + `wasm32-unknown-unknown` target
- [Soroban CLI](https://soroban.stellar.org/docs/getting-started/setup)
- Node.js 20+
- Docker & Docker Compose
- PostgreSQL 15+ (or use Docker)

---

## Quick Start

### 1. Clone & configure environment

```bash
git clone https://github.com/your-org/soroban-sme-financing.git
cd soroban-sme-financing
cp .env.example .env
cp backend/.env.example backend/.env
cp frontend/.env.local.example frontend/.env.local
# Edit each .env file with your values
```

### 2. Start infrastructure with Docker

```bash
docker-compose up -d
```

### 3. Build & deploy smart contracts

```bash
# Install Soroban CLI
cargo install --locked soroban-cli

# Add wasm target
rustup target add wasm32-unknown-unknown

# Build all contracts
cd contracts
cargo build --target wasm32-unknown-unknown --release

# Deploy to Stellar Testnet (run for each contract)
soroban contract deploy \
  --wasm target/wasm32-unknown-unknown/release/inventory_token.wasm \
  --source YOUR_SECRET_KEY \
  --rpc-url https://soroban-testnet.stellar.org \
  --network-passphrase "Test SDF Network ; September 2015"

# Update contract addresses in backend/.env
```

### 4. Run database migrations

```bash
cd backend
npm install
npm run migrate
```

### 5. Start backend

```bash
cd backend
npm run dev
```

### 6. Start frontend

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Environment Variables

### Root `.env`

| Variable | Description | Example |
|---|---|---|
| `POSTGRES_USER` | PostgreSQL username | `postgres` |
| `POSTGRES_PASSWORD` | PostgreSQL password | `secret` |
| `POSTGRES_DB` | Database name | `sme_financing` |

### Backend `backend/.env`

| Variable | Description | Example |
|---|---|---|
| `PORT` | API server port | `4000` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://postgres:secret@localhost:5432/sme_financing` |
| `JWT_SECRET` | JWT signing secret (min 32 chars) | `your-super-secret-key` |
| `JWT_EXPIRES_IN` | JWT expiry duration | `7d` |
| `STELLAR_NETWORK` | Network name | `testnet` |
| `STELLAR_RPC_URL` | Soroban RPC endpoint | `https://soroban-testnet.stellar.org` |
| `STELLAR_NETWORK_PASSPHRASE` | Network passphrase | `Test SDF Network ; September 2015` |
| `INVENTORY_TOKEN_CONTRACT_ID` | Deployed contract address | `CXXX...` |
| `LOAN_MANAGER_CONTRACT_ID` | Deployed contract address | `CXXX...` |
| `CREDIT_SCORE_CONTRACT_ID` | Deployed contract address | `CXXX...` |
| `LENDER_MARKETPLACE_CONTRACT_ID` | Deployed contract address | `CXXX...` |

### Frontend `frontend/.env.local`

| Variable | Description | Example |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Backend API base URL | `http://localhost:4000/api` |
| `NEXT_PUBLIC_STELLAR_NETWORK` | Stellar network | `testnet` |
| `NEXT_PUBLIC_STELLAR_RPC_URL` | Soroban RPC URL | `https://soroban-testnet.stellar.org` |

---

## API Endpoints

### Auth

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| `POST` | `/api/auth/register` | Register new SME user | No |
| `POST` | `/api/auth/login` | Login and receive JWT | No |

### Inventory

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| `GET` | `/api/inventory` | List all inventory items | Yes |
| `POST` | `/api/inventory` | Create inventory item | Yes |
| `GET` | `/api/inventory/:id` | Get single item | Yes |
| `PUT` | `/api/inventory/:id` | Update item | Yes |
| `DELETE` | `/api/inventory/:id` | Delete item | Yes |
| `POST` | `/api/inventory/:id/tokenize` | Mint inventory token on-chain | Yes |

### Loans

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| `POST` | `/api/loans/apply` | Apply for a loan | Yes |
| `GET` | `/api/loans` | List user's loans | Yes |
| `GET` | `/api/loans/:id` | Get loan details | Yes |
| `POST` | `/api/loans/:id/repay` | Repay a loan | Yes |
| `POST` | `/api/loans/:id/approve` | Approve loan (admin) | Yes |

### Credit

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| `GET` | `/api/credit/score` | Get current credit score | Yes |
| `POST` | `/api/credit/recalculate` | Trigger score recalculation | Yes |

### Lender Marketplace

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| `GET` | `/api/lender/opportunities` | List funding opportunities | Yes |
| `POST` | `/api/lender/fund` | Fund a loan opportunity | Yes |
| `GET` | `/api/lender/portfolio` | Get lender portfolio | Yes |

---

## Smart Contract Functions

### InventoryToken

| Function | Parameters | Returns | Description |
|---|---|---|---|
| `mint` | `to: Address, amount: i128, metadata: TokenMetadata` | `()` | Mint tokens for inventory |
| `burn` | `from: Address, amount: i128` | `()` | Burn tokens |
| `transfer` | `from: Address, to: Address, amount: i128` | `()` | Transfer tokens |
| `get_balance` | `owner: Address` | `i128` | Get token balance |
| `get_metadata` | `owner: Address` | `TokenMetadata` | Get token metadata |

### LoanManager

| Function | Parameters | Returns | Description |
|---|---|---|---|
| `apply_loan` | `borrower: Address, amount: i128, collateral_token: Address, duration_days: u32` | `u64` | Apply for loan, returns loan ID |
| `approve_loan` | `loan_id: u64, lender: Address` | `()` | Approve and fund loan |
| `repay_loan` | `loan_id: u64, borrower: Address` | `()` | Repay loan principal + interest |
| `liquidate` | `loan_id: u64` | `()` | Liquidate defaulted loan |
| `get_loan_status` | `loan_id: u64` | `LoanStatus` | Get current loan state |

### CreditScore

| Function | Parameters | Returns | Description |
|---|---|---|---|
| `update_score` | `address: Address, score: u32` | `()` | Update credit score |
| `get_score` | `address: Address` | `u32` | Get current score |
| `calculate_score` | `address: Address, turnover: i128, repayment_history: Vec<bool>` | `u32` | Calculate score from metrics |

### LenderMarketplace

| Function | Parameters | Returns | Description |
|---|---|---|---|
| `list_opportunity` | `loan_id: u64, borrower: Address, amount: i128, interest_rate: u32` | `()` | List loan for funding |
| `fund_loan` | `loan_id: u64, lender: Address, amount: i128` | `()` | Fund a listed opportunity |
| `get_opportunities` | | `Vec<Opportunity>` | List all open opportunities |

---

## Development

### Running Tests

```bash
# Smart contract tests
cd contracts
cargo test

# Backend tests
cd backend
npm test

# Frontend tests
cd frontend
npm test
```

### Linting

```bash
# Backend
cd backend && npm run lint

# Frontend
cd frontend && npm run lint
```

---

## License

MIT
