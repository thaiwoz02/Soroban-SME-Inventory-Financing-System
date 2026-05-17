'use client';

import { useEffect, useState, useCallback } from 'react';
import { TopBar } from '@/components/layout/TopBar';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import { lenderApi, getErrorMessage } from '@/lib/api';
import { formatCurrency, formatBps, formatDate } from '@/lib/utils';
import type { MarketplaceOpportunity } from '@/types';

export default function MarketplacePage() {
  const [opportunities, setOpportunities] = useState<MarketplaceOpportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [funding, setFunding] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await lenderApi.opportunities();
      setOpportunities(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleFund = async (opp: MarketplaceOpportunity) => {
    if (!confirm(`Fund ${formatCurrency(opp.amount)} to ${opp.borrower_company}?`)) return;
    setFunding(opp.loan_id);
    setError('');
    try {
      await lenderApi.fund(opp.loan_id, opp.amount);
      setOpportunities((prev) => prev.filter((o) => o.loan_id !== opp.loan_id));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setFunding(null);
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div>
      <TopBar
        title="Lender Marketplace"
        subtitle="Browse and fund SME loan opportunities"
        action={
          <button onClick={load} className="btn-secondary text-sm">
            ↻ Refresh
          </button>
        }
      />

      <div className="p-6">
        {error && (
          <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>
        )}

        {opportunities.length === 0 ? (
          <EmptyState
            icon="🏪"
            title="No open opportunities"
            description="There are no pending loan applications available for funding right now. Check back soon."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {opportunities.map((opp) => (
              <div key={opp.loan_id} className="card flex flex-col gap-4">
                <div>
                  <p className="text-xs text-slate-500 uppercase tracking-wide">Borrower</p>
                  <p className="text-sm font-semibold text-slate-900">{opp.borrower_company}</p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-slate-500">Loan Amount</p>
                    <p className="text-base font-bold text-slate-900">{formatCurrency(opp.amount)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Interest Rate</p>
                    <p className="text-base font-bold text-green-700">{formatBps(opp.interest_rate_bps)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Duration</p>
                    <p className="text-sm font-medium text-slate-700">{opp.duration_days} days</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Listed</p>
                    <p className="text-sm text-slate-500">{formatDate(opp.created_at)}</p>
                  </div>
                </div>

                {opp.on_chain_loan_id && (
                  <p className="text-xs text-slate-400 font-mono truncate">
                    On-chain ID: {opp.on_chain_loan_id}
                  </p>
                )}

                <button
                  onClick={() => handleFund(opp)}
                  disabled={funding === opp.loan_id}
                  className="btn-primary w-full mt-auto"
                >
                  {funding === opp.loan_id ? <Spinner size="sm" /> : `Fund ${formatCurrency(opp.amount)}`}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
