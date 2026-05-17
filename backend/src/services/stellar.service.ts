import * as StellarSdk from '@stellar/stellar-sdk';
import { sorobanServer, networkPassphrase, contractIds } from '../config/stellar';
import { InventoryItem } from '../models/inventory.model';
import { query } from '../config/database';

interface User {
  id: string;
  stellar_public_key: string | null;
}

interface ApplyLoanResult {
  loanId: string;
  txHash: string;
}

/**
 * Service layer for interacting with Soroban smart contracts.
 *
 * In production, the backend acts as a relayer — it builds and submits
 * transactions on behalf of users who have registered their Stellar keypairs.
 * For a production system, consider using a custodial wallet or requiring
 * users to sign transactions client-side via Freighter/Albedo.
 */
class StellarService {
  /**
   * Retrieve the Stellar keypair for a user from the database.
   * In production, private keys should be stored encrypted or managed
   * via a KMS — never in plaintext.
   */
  private async getUserKeypair(userId: string): Promise<StellarSdk.Keypair> {
    const [user] = await query<User>(
      'SELECT stellar_public_key FROM users WHERE id = $1',
      [userId]
    );

    if (!user?.stellar_public_key) {
      throw new Error('User has no Stellar public key configured');
    }

    // NOTE: In a real system, retrieve the secret key from a secure vault.
    // This is a placeholder — do NOT store secret keys in the database.
    throw new Error(
      'Private key management not implemented. Use client-side signing.'
    );
  }

  /**
   * Build, simulate, and submit a Soroban contract invocation.
   */
  private async invokeContract(
    sourceKeypair: StellarSdk.Keypair,
    contractId: string,
    method: string,
    args: StellarSdk.xdr.ScVal[]
  ): Promise<StellarSdk.SorobanRpc.Api.GetTransactionResponse> {
    const account = await sorobanServer.getAccount(
      sourceKeypair.publicKey()
    );

    const contract = new StellarSdk.Contract(contractId);

    const tx = new StellarSdk.TransactionBuilder(account, {
      fee: StellarSdk.BASE_FEE,
      networkPassphrase,
    })
      .addOperation(contract.call(method, ...args))
      .setTimeout(30)
      .build();

    // Simulate to get the footprint and resource fees
    const simResult = await sorobanServer.simulateTransaction(tx);

    if (StellarSdk.SorobanRpc.Api.isSimulationError(simResult)) {
      throw new Error(`Simulation failed: ${simResult.error}`);
    }

    const preparedTx = StellarSdk.SorobanRpc.assembleTransaction(
      tx,
      simResult
    ).build();

    preparedTx.sign(sourceKeypair);

    const sendResult = await sorobanServer.sendTransaction(preparedTx);

    if (sendResult.status === 'ERROR') {
      throw new Error(`Transaction failed: ${JSON.stringify(sendResult.errorResult)}`);
    }

    // Poll for confirmation
    let getResult = await sorobanServer.getTransaction(sendResult.hash);
    let attempts = 0;

    while (
      getResult.status === StellarSdk.SorobanRpc.Api.GetTransactionStatus.NOT_FOUND &&
      attempts < 10
    ) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      getResult = await sorobanServer.getTransaction(sendResult.hash);
      attempts++;
    }

    return getResult;
  }

  /**
   * Mint inventory tokens for a given item.
   */
  async mintInventoryToken(
    userId: string,
    item: InventoryItem,
    amount: number
  ): Promise<string> {
    const keypair = await this.getUserKeypair(userId);

    const toAddress = StellarSdk.Address.fromString(keypair.publicKey());

    const metadata = StellarSdk.xdr.ScVal.scvMap([
      new StellarSdk.xdr.ScMapEntry({
        key: StellarSdk.xdr.ScVal.scvSymbol('name'),
        val: StellarSdk.xdr.ScVal.scvString(item.name),
      }),
      new StellarSdk.xdr.ScMapEntry({
        key: StellarSdk.xdr.ScVal.scvSymbol('sku'),
        val: StellarSdk.xdr.ScVal.scvString(item.sku),
      }),
    ]);

    const args = [
      toAddress.toScVal(),
      StellarSdk.nativeToScVal(BigInt(amount), { type: 'i128' }),
      metadata,
    ];

    const result = await this.invokeContract(
      keypair,
      contractIds.inventoryToken,
      'mint',
      args
    );

    if (result.status !== StellarSdk.SorobanRpc.Api.GetTransactionStatus.SUCCESS) {
      throw new Error('Mint transaction failed');
    }

    return result.txHash ?? '';
  }

  /**
   * Submit a loan application to the LoanManager contract.
   */
  async applyLoan(
    userId: string,
    amount: number,
    durationDays: number,
    interestRateBps: number
  ): Promise<ApplyLoanResult> {
    const keypair = await this.getUserKeypair(userId);
    const borrowerAddress = StellarSdk.Address.fromString(keypair.publicKey());
    const collateralAddress = StellarSdk.Address.fromString(
      contractIds.inventoryToken
    );

    const args = [
      borrowerAddress.toScVal(),
      StellarSdk.nativeToScVal(BigInt(amount), { type: 'i128' }),
      collateralAddress.toScVal(),
      StellarSdk.nativeToScVal(durationDays, { type: 'u32' }),
      StellarSdk.nativeToScVal(interestRateBps, { type: 'u32' }),
    ];

    const result = await this.invokeContract(
      keypair,
      contractIds.loanManager,
      'apply_loan',
      args
    );

    if (result.status !== StellarSdk.SorobanRpc.Api.GetTransactionStatus.SUCCESS) {
      throw new Error('apply_loan transaction failed');
    }

    // Extract the returned loan ID from the result
    const returnVal = result.returnValue;
    const loanId = returnVal
      ? StellarSdk.scValToNative(returnVal).toString()
      : '0';

    return { loanId, txHash: result.txHash ?? '' };
  }

  /**
   * Approve a loan on-chain.
   */
  async approveLoan(userId: string, onChainLoanId: string): Promise<string> {
    const keypair = await this.getUserKeypair(userId);
    const lenderAddress = StellarSdk.Address.fromString(keypair.publicKey());

    const args = [
      StellarSdk.nativeToScVal(BigInt(onChainLoanId), { type: 'u64' }),
      lenderAddress.toScVal(),
    ];

    const result = await this.invokeContract(
      keypair,
      contractIds.loanManager,
      'approve_loan',
      args
    );

    if (result.status !== StellarSdk.SorobanRpc.Api.GetTransactionStatus.SUCCESS) {
      throw new Error('approve_loan transaction failed');
    }

    return result.txHash ?? '';
  }

  /**
   * Repay a loan on-chain.
   */
  async repayLoan(userId: string, onChainLoanId: string): Promise<string> {
    const keypair = await this.getUserKeypair(userId);
    const borrowerAddress = StellarSdk.Address.fromString(keypair.publicKey());

    const args = [
      StellarSdk.nativeToScVal(BigInt(onChainLoanId), { type: 'u64' }),
      borrowerAddress.toScVal(),
    ];

    const result = await this.invokeContract(
      keypair,
      contractIds.loanManager,
      'repay_loan',
      args
    );

    if (result.status !== StellarSdk.SorobanRpc.Api.GetTransactionStatus.SUCCESS) {
      throw new Error('repay_loan transaction failed');
    }

    return result.txHash ?? '';
  }
}

export const stellarService = new StellarService();
