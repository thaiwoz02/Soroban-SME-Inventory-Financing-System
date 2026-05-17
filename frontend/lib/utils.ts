import type { LoanStatus } from '@/types';

/** Format a number as USD currency */
export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(value);
}

/** Format basis points as a percentage string */
export function formatBps(bps: number): string {
  return `${(bps / 100).toFixed(2)}%`;
}

/** Format a date string to a readable format */
export function formatDate(dateStr: string): string {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(dateStr));
}

/** Map a loan status to a badge variant */
export function loanStatusBadge(status: LoanStatus): string {
  const map: Record<LoanStatus, string> = {
    pending: 'badge-yellow',
    active: 'badge-blue',
    repaid: 'badge-green',
    liquidated: 'badge-red',
    rejected: 'badge-slate',
  };
  return map[status] ?? 'badge-slate';
}

/** Truncate a Stellar address for display */
export function truncateAddress(address: string, chars = 6): string {
  if (address.length <= chars * 2) return address;
  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}

/** Credit score tier label */
export function creditScoreLabel(score: number): { label: string; color: string } {
  if (score >= 800) return { label: 'Excellent', color: 'text-green-600' };
  if (score >= 650) return { label: 'Good', color: 'text-blue-600' };
  if (score >= 500) return { label: 'Fair', color: 'text-yellow-600' };
  if (score >= 300) return { label: 'Poor', color: 'text-orange-600' };
  return { label: 'Very Poor', color: 'text-red-600' };
}
