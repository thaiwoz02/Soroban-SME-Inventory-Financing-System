'use client';

import { useEffect, useState } from 'react';
import { TopBar } from '@/components/layout/TopBar';
import { StatCard } from '@/components/ui/StatCard';
import { Spinner } from '@/components/ui/Spinner';
import { useAuthStore } from '@/store/auth.store';
import { inventoryApi, loanApi, creditApi, lenderApi, getErrorMessage } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import type { InventoryItem, Loan, CreditScore, LenderPortfolio } from '@/types';

export default function DashboardPage() {
  const { user } = useAuthStore();
  const isLender = user?.role === 'lender';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // SME state
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [creditScore, setCreditScore] = useState<CreditScore | null>(null);

  // Lender state
  const [portfolio, setPortfolio] = useState<LenderPortfolio | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        if (isLender) {
          const p = await lenderApi.portfolio();
          setPortfolio(p);
        } else {
          const [inv, ls, cs] = await Promise.all([
            inventoryApi.list(),
            loanApi.list(),
            creditApi.getScore(),
          ]);
          setInventory(inv);
          setLoans(ls);
          setCreditScore(cs.credit_score);
        }
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [isLender]);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</div>
      </div>
    );
  }

  return (
    <div>
      <TopBar
        title={`Welcome, ${user?.company_name}`}
        subtitle={`${isLender ? 'Lender' : 'SME'} Dashboard`}
      />

      <div className="p-6 space-y-6">
        {isLender && portfolio ? (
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

            <div className="card">
              <h2 className="text-sm font-semibold text-slate-700 mb-4">Recent Portfolio Activity</h2>
              {portfolio.loans.length === 0 ? (
                <p className="text-sm text-slate-500">No loans funded yet. Visit the Marketplace to get started.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {portfolio.loans.slice(0, 5).map((loan) => (
                    <li key={loan.id} className="flex items-center justify-between py-3">
                      <div>
                        <p className="text-sm font-medium text-slate-900">{formatCurrency(loan.amount)}</p>
                        <p className="text-xs text-slate-500">{loan.duration_days} days · {(loan.interest_rate_bps / 100).toFixed(1)}% APR</p>
                      </div>
                      <span className={`badge ${loan.status === 'active' ? 'badge-blue' : loan.status === 'repaid' ? 'badge-green' : 'badge-slate'}`}>
                        {loan.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Inventory Items"
                value={inventory.length}
                icon="📦"
                color="blue"
              />
              <StatCard
                label="Total Inventory Value"
                value={formatCurrency(inventory.reduce((s, i) => s + i.total_value, 0))}
                icon="💵"
                color="green"
              />
              <StatCard
                label="Active Loans"
                value={loans.filter((l) => l.status === 'active').length}
                icon="💳"
                color="yellow"
              />
              <StatCard
                label="Credit Score"
                value={creditScore?.score ?? '—'}
                sub={creditScore ? `Updated ${new Date(creditScore.last_calculated_at).toLocaleDateString()}` : 'Not yet calculated'}
                icon="📊"
                color="purple"
              />
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Recent inventory */}
              <div className="card">
                <h2 className="text-sm font-semibold text-slate-700 mb-4">Recent Inventory</h2>
                {inventory.length === 0 ? (
                  <p className="text-sm text-slate-500">No inventory items yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {inventory.slice(0, 5).map((item) => (
                      <li key={item.id} className="flex items-center justify-between py-3">
                        <div>
                          <p className="text-sm font-medium text-slate-900">{item.name}</p>
                          <p className="text-xs text-slate-500">SKU: {item.sku} · Qty: {item.quantity}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium">{formatCurrency(item.total_value)}</p>
                          {item.is_tokenized && <span className="badge badge-green">Tokenized</span>}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Recent loans */}
              <div className="card">
                <h2 className="text-sm font-semibold text-slate-700 mb-4">Recent Loans</h2>
                {loans.length === 0 ? (
                  <p className="text-sm text-slate-500">No loans yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {loans.slice(0, 5).map((loan) => (
                      <li key={loan.id} className="flex items-center justify-between py-3">
                        <div>
                          <p className="text-sm font-medium text-slate-900">{formatCurrency(loan.amount)}</p>
                          <p className="text-xs text-slate-500">{loan.duration_days} days</p>
                        </div>
                        <span className={`badge ${loan.status === 'active' ? 'badge-blue' : loan.status === 'repaid' ? 'badge-green' : loan.status === 'pending' ? 'badge-yellow' : 'badge-slate'}`}>
                          {loan.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
