'use client';

import { useEffect, useState } from 'react';
import { TopBar } from '@/components/layout/TopBar';
import { Spinner } from '@/components/ui/Spinner';
import { creditApi, getErrorMessage } from '@/lib/api';
import { creditScoreLabel, formatCurrency, formatDate } from '@/lib/utils';
import type { CreditScore } from '@/types';

export default function CreditPage() {
  const [record, setRecord] = useState<CreditScore | null>(null);
  const [loading, setLoading] = useState(true);
  const [recalculating, setRecalculating] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    creditApi
      .getScore()
      .then((res) => {
        setRecord(res.credit_score);
        if (res.message) setMessage(res.message);
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const handleRecalculate = async () => {
    setRecalculating(true);
    setError('');
    try {
      const newScore = await creditApi.recalculate();
      // Refresh full record
      const res = await creditApi.getScore();
      setRecord(res.credit_score);
      setMessage(`Score updated to ${newScore}`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setRecalculating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  const tier = record ? creditScoreLabel(record.score) : null;
  const scorePercent = record ? (record.score / 1000) * 100 : 0;

  return (
    <div>
      <TopBar
        title="Credit Score"
        subtitle="Your financial identity on the Soroban network"
        action={
          <button onClick={handleRecalculate} disabled={recalculating} className="btn-secondary">
            {recalculating ? <Spinner size="sm" /> : '↻ Recalculate'}
          </button>
        }
      />

      <div className="p-6 space-y-6 max-w-2xl">
        {error && (
          <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>
        )}

        {!record ? (
          <div className="card text-center py-12">
            <span className="text-4xl">📊</span>
            <h2 className="mt-3 text-base font-semibold text-slate-900">No credit score yet</h2>
            <p className="mt-1 text-sm text-slate-500 max-w-sm mx-auto">
              {message || 'Apply for a loan and build your repayment history to generate a credit score.'}
            </p>
            <button onClick={handleRecalculate} disabled={recalculating} className="btn-primary mt-4">
              {recalculating ? <Spinner size="sm" /> : 'Calculate Score'}
            </button>
          </div>
        ) : (
          <>
            {/* Score gauge */}
            <div className="card text-center">
              <p className="text-sm text-slate-500 mb-1">Your Credit Score</p>
              <p className={`text-6xl font-bold ${tier?.color}`}>{record.score}</p>
              <p className={`text-lg font-semibold mt-1 ${tier?.color}`}>{tier?.label}</p>
              <p className="text-xs text-slate-400 mt-1">out of 1000</p>

              {/* Progress bar */}
              <div className="mt-4 h-3 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-red-400 via-yellow-400 to-green-500 transition-all duration-700"
                  style={{ width: `${scorePercent}%` }}
                  role="progressbar"
                  aria-valuenow={record.score}
                  aria-valuemin={0}
                  aria-valuemax={1000}
                />
              </div>

              <div className="flex justify-between text-xs text-slate-400 mt-1">
                <span>0</span>
                <span>300</span>
                <span>600</span>
                <span>1000</span>
              </div>
            </div>

            {/* Breakdown */}
            <div className="card">
              <h2 className="text-sm font-semibold text-slate-700 mb-4">Score Breakdown</h2>
              <dl className="space-y-3">
                <div className="flex justify-between text-sm">
                  <dt className="text-slate-500">Total Inventory Turnover</dt>
                  <dd className="font-medium text-slate-900">{formatCurrency(record.total_turnover)}</dd>
                </div>
                <div className="flex justify-between text-sm">
                  <dt className="text-slate-500">On-time Repayments</dt>
                  <dd className="font-medium text-green-700">{record.on_time_repayments}</dd>
                </div>
                <div className="flex justify-between text-sm">
                  <dt className="text-slate-500">Missed / Late Repayments</dt>
                  <dd className="font-medium text-red-600">{record.missed_repayments}</dd>
                </div>
                <div className="flex justify-between text-sm">
                  <dt className="text-slate-500">Last Updated</dt>
                  <dd className="text-slate-700">{formatDate(record.last_calculated_at)}</dd>
                </div>
              </dl>
            </div>

            {/* Score tiers reference */}
            <div className="card">
              <h2 className="text-sm font-semibold text-slate-700 mb-3">Score Tiers</h2>
              <ul className="space-y-2 text-sm">
                {[
                  { range: '800–1000', label: 'Excellent', color: 'text-green-600', bg: 'bg-green-50' },
                  { range: '650–799', label: 'Good', color: 'text-blue-600', bg: 'bg-blue-50' },
                  { range: '500–649', label: 'Fair', color: 'text-yellow-600', bg: 'bg-yellow-50' },
                  { range: '300–499', label: 'Poor', color: 'text-orange-600', bg: 'bg-orange-50' },
                  { range: '0–299', label: 'Very Poor', color: 'text-red-600', bg: 'bg-red-50' },
                ].map((tier) => (
                  <li key={tier.range} className={`flex items-center justify-between rounded-lg px-3 py-2 ${tier.bg}`}>
                    <span className={`font-medium ${tier.color}`}>{tier.label}</span>
                    <span className="text-slate-500">{tier.range}</span>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
