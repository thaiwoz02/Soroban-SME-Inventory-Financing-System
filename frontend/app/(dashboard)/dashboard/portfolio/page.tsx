'use client';

import { useEffect, useState } from 'react';
import { TopBar } from '@/components/layout/TopBar';
import { StatCard } from '@/components/ui/StatCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import { lenderApi, getErrorMessage } from '@/lib/api';
import { formatCurrency, formatDate, formatBps, loanStatusBadge } from '@/lib/utils';
import type { LenderPortfolio } from '@/types';

export default function PortfolioPage() {
  const [portfolio, setPortfolio] = useState<LenderPortfolio | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    lenderApi
      .portfolio()
      .then(setPortfolio)
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div>
      <TopBar title="My Portfolio" subtitle="Track your funded loans and returns" />

      <div className="p-6 space-y-6">
        {error && (
          <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>
        )}

        {portfolio && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <StatCard
                label="Total Invested"
                value={formatCurrency(portfolio.summary.total_invested)}
                icon="💰"
                color="green"
              />
              <StatCard
                label="Active Loans"
                value={portfolio.summary.active_loans}
                icon="📋"
                color="blue"
              />
              <StatCard
                label="Repaid Loans"
                value={portfolio.summary.repaid_loans}
                icon="✅"
                color="purple"
              />
            </div>

            {portfolio.loans.length === 0 ? (
              <EmptyState
                icon="💼"
                title="No funded loans yet"
                description="Visit the Marketplace to find and fund SME loan opportunities."
              />
            ) : (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50">
                    <tr>
                      {['Amount', 'Interest Rate', 'Duration', 'Status', 'Funded On', 'Tx Hash'].map((h) => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wide">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {portfolio.loans.map((loan) => (
                      <tr key={loan.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 text-sm font-medium text-slate-900">{formatCurrency(loan.amount)}</td>
                        <td className="px-4 py-3 text-sm text-slate-700">{formatBps(loan.interest_rate_bps)}</td>
                        <td className="px-4 py-3 text-sm text-slate-700">{loan.duration_days} days</td>
                        <td className="px-4 py-3">
                          <span className={`badge ${loanStatusBadge(loan.status)}`}>{loan.status}</span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-400">{formatDate(loan.created_at)}</td>
                        <td className="px-4 py-3">
                          {loan.apply_tx_hash ? (
                            <a
                              href={`https://stellar.expert/explorer/testnet/tx/${loan.apply_tx_hash}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-mono text-brand-600 hover:text-brand-800"
                            >
                              {loan.apply_tx_hash.slice(0, 10)}…
                            </a>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
