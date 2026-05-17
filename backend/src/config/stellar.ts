import * as StellarSdk from '@stellar/stellar-sdk';

const NETWORK = process.env['STELLAR_NETWORK'] ?? 'testnet';
const RPC_URL =
  process.env['STELLAR_RPC_URL'] ?? 'https://soroban-testnet.stellar.org';
const NETWORK_PASSPHRASE =
  process.env['STELLAR_NETWORK_PASSPHRASE'] ??
  StellarSdk.Networks.TESTNET;

/** Soroban RPC server instance. */
export const sorobanServer = new StellarSdk.SorobanRpc.Server(RPC_URL, {
  allowHttp: NETWORK !== 'mainnet',
});

/** Active network passphrase. */
export const networkPassphrase = NETWORK_PASSPHRASE;

/** Contract IDs loaded from environment. */
export const contractIds = {
  inventoryToken: process.env['INVENTORY_TOKEN_CONTRACT_ID'] ?? '',
  loanManager: process.env['LOAN_MANAGER_CONTRACT_ID'] ?? '',
  creditScore: process.env['CREDIT_SCORE_CONTRACT_ID'] ?? '',
  lenderMarketplace: process.env['LENDER_MARKETPLACE_CONTRACT_ID'] ?? '',
} as const;

export type ContractName = keyof typeof contractIds;

/**
 * Build a Soroban contract instance for the given contract name.
 * The caller is responsible for providing a valid keypair for signing.
 */
export function getContract(
  name: ContractName,
  sourceKeypair: StellarSdk.Keypair
): StellarSdk.Contract {
  const contractId = contractIds[name];
  if (!contractId) {
    throw new Error(`Contract ID for "${name}" is not configured`);
  }
  return new StellarSdk.Contract(contractId);
}

export { StellarSdk };
