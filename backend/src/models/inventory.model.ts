export interface InventoryItem {
  id: string;
  user_id: string;
  name: string;
  sku: string;
  description: string | null;
  quantity: number;
  unit_value: number;
  total_value: number;
  /** On-chain token contract address, set after tokenization */
  token_contract_address: string | null;
  /** On-chain token balance */
  token_balance: number;
  is_tokenized: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateInventoryItemDto {
  name: string;
  sku: string;
  description?: string;
  quantity: number;
  unit_value: number;
}

export interface UpdateInventoryItemDto {
  name?: string;
  description?: string;
  quantity?: number;
  unit_value?: number;
}

export interface TokenizeInventoryDto {
  amount: number;
}
