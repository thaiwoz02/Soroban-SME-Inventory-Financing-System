import axios, { AxiosError } from 'axios';
import type {
  AuthResponse,
  InventoryItem,
  CreateInventoryItemDto,
  Loan,
  ApplyLoanDto,
  CreditScore,
  MarketplaceOpportunity,
  LenderPortfolio,
} from '@/types';

const BASE_URL = process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:4000/api';

export const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT from localStorage on every request
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
  }
  return config;
});

// Redirect to login on 401
api.interceptors.response.use(
  (res) => res,
  (err: AxiosError) => {
    if (err.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// ─── Auth ─────────────────────────────────────────────────────────────────────

export const authApi = {
  register: (data: {
    email: string;
    password: string;
    company_name: string;
    stellar_public_key?: string;
    role?: 'sme' | 'lender';
  }) => api.post<AuthResponse>('/auth/register', data).then((r) => r.data),

  login: (data: { email: string; password: string }) =>
    api.post<AuthResponse>('/auth/login', data).then((r) => r.data),

  me: () => api.get<{ user: AuthResponse['user'] }>('/auth/me').then((r) => r.data.user),
};

// ─── Inventory ────────────────────────────────────────────────────────────────

export const inventoryApi = {
  list: () =>
    api.get<{ items: InventoryItem[] }>('/inventory').then((r) => r.data.items),

  get: (id: string) =>
    api.get<{ item: InventoryItem }>(`/inventory/${id}`).then((r) => r.data.item),

  create: (data: CreateInventoryItemDto) =>
    api.post<{ item: InventoryItem }>('/inventory', data).then((r) => r.data.item),

  update: (id: string, data: Partial<CreateInventoryItemDto>) =>
    api.put<{ item: InventoryItem }>(`/inventory/${id}`, data).then((r) => r.data.item),

  delete: (id: string) => api.delete(`/inventory/${id}`),

  tokenize: (id: string, amount: number) =>
    api
      .post<{ item: InventoryItem; tx_hash: string }>(`/inventory/${id}/tokenize`, { amount })
      .then((r) => r.data),
};

// ─── Loans ────────────────────────────────────────────────────────────────────

export const loanApi = {
  apply: (data: ApplyLoanDto) =>
    api.post<{ loan: Loan }>('/loans/apply', data).then((r) => r.data.loan),

  list: () => api.get<{ loans: Loan[] }>('/loans').then((r) => r.data.loans),

  get: (id: string) =>
    api.get<{ loan: Loan }>(`/loans/${id}`).then((r) => r.data.loan),

  repay: (id: string) =>
    api.post<{ loan: Loan }>(`/loans/${id}/repay`).then((r) => r.data.loan),

  approve: (id: string) =>
    api.post<{ loan: Loan }>(`/loans/${id}/approve`).then((r) => r.data.loan),
};

// ─── Credit ───────────────────────────────────────────────────────────────────

export const creditApi = {
  getScore: () =>
    api
      .get<{ credit_score: CreditScore | null; message?: string }>('/credit/score')
      .then((r) => r.data),

  recalculate: () =>
    api.post<{ score: number }>('/credit/recalculate').then((r) => r.data.score),
};

// ─── Lender ───────────────────────────────────────────────────────────────────

export const lenderApi = {
  opportunities: () =>
    api
      .get<{ opportunities: MarketplaceOpportunity[] }>('/lender/opportunities')
      .then((r) => r.data.opportunities),

  fund: (loan_id: string, amount: number) =>
    api.post<{ loan: Loan }>('/lender/fund', { loan_id, amount }).then((r) => r.data.loan),

  portfolio: () =>
    api.get<LenderPortfolio>('/lender/portfolio').then((r) => r.data),
};

// ─── Error helper ─────────────────────────────────────────────────────────────

export function getErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { error?: string } | undefined;
    return data?.error ?? err.message;
  }
  if (err instanceof Error) return err.message;
  return 'An unexpected error occurred';
}
