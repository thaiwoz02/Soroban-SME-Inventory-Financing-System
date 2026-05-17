'use client';

import { useEffect, useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { TopBar } from '@/components/layout/TopBar';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import { loanApi, inventoryApi, getErrorMessage } from '@/lib/api';
import { formatCurrency, formatDate, formatBps, loanStatusBadge } from '@/lib/utils';
import type { Loan, InventoryItem, ApplyLoanDto } from '@/types';

export default function LoansPage() {
  const [loans, setLoans] = useState<Loan[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showApply, setShowApply] = useState(false);
  const [actionError, setActionError] = useState('');

  const form = useForm<ApplyLoanDto>();

  const load = useCallback(async () => {
    try {
      const [ls, inv] = await Promise.all([loanApi.list(), inventoryApi.list()]);
      setLoans(ls);
      setInventory(inv.filter((i) => i.is_tokenized));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleApply = async (data: ApplyLoanDto) => {
    setActionError('');
    try {
      const loan = await loanApi.apply(data);
      setLoans((prev) => [loan, ...prev]);
      setShowApply(false);
      form.reset();
    } catch (err) {
      setActionError(getErrorMessage(err));
    }
  };

  const handleRepay = async (id: string) => {
    if (!confirm('Confirm loan repayment?')) return;
    try {
      const updated = await loanApi.repay(id);
      setLoans((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
    } catch (err) {
      alert(getErrorMessage(err));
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
        title="My Loans"
        subtitle="Apply for and manage your loans"
        action={
          <button onClick={() => { setShowApply(true); setActionError(''); }} className="btn-primary">
            + Apply for Loan
          </button>
        }
      />

      <div className="p-6">
        {loans.length === 0 ? (
          <EmptyState
            icon="💳"
            title="No loans yet"
            description="Tokenize your inventory first, then apply for a loan using it as collateral."
            action={
              <button onClick={() => setShowApply(true)} className="btn-primary">
                Apply for Loan
              </button>
            }
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  {['Amount', 'Interest Rate', 'Duration', 'Status', 'Applied', 'Actions'].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wide">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loans.map((loan) => (
                  <tr key={loan.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-sm font-medium text-slate-900">{formatCurrency(loan.amount)}</td>
                    <td className="px-4 py-3 text-sm text-slate-700">{formatBps(loan.interest_rate_bps)}</td>
                    <td className="px-4 py-3 text-sm text-slate-700">{loan.duration_days} days</td>
                    <td className="px-4 py-3">
                      <span className={`badge ${loanStatusBadge(loan.status)}`}>{loan.status}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">{formatDate(loan.created_at)}</td>
                    <td className="px-4 py-3">
                      {loan.status === 'active' && (
                        <button
                          onClick={() => handleRepay(loan.id)}
                          className="text-xs font-medium text-green-600 hover:text-green-800"
                        >
                          Repay
                        </button>
                      )}
                      {loan.apply_tx_hash && (
                        <a
                          href={`https://stellar.expert/explorer/testnet/tx/${loan.apply_tx_hash}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-2 text-xs text-slate-400 hover:text-brand-600"
                        >
                          View tx ↗
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={showApply} onClose={() => { setShowApply(false); form.reset(); setActionError(''); }} title="Apply for a Loan">
        {inventory.length === 0 ? (
          <div className="py-4 text-center text-sm text-slate-500">
            You need at least one tokenized inventory item to apply for a loan.
          </div>
        ) : (
          <form onSubmit={form.handleSubmit(handleApply)} className="space-y-4">
            <div>
              <label className="label">Collateral (Tokenized Inventory)</label>
              <select className="input" {...form.register('inventory_item_id', { required: true })}>
                <option value="">Select item…</option>
                {inventory.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} — {formatCurrency(item.total_value)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Loan Amount (USD)</label>
              <input type="number" min={1} step="0.01" className="input" {...form.register('amount', { required: true, valueAsNumber: true })} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Duration (days)</label>
                <input type="number" min={1} max={365} className="input" {...form.register('duration_days', { required: true, valueAsNumber: true })} />
              </div>
              <div>
                <label className="label">Interest Rate (bps)</label>
                <input type="number" min={0} max={10000} className="input" placeholder="e.g. 1000 = 10%" {...form.register('interest_rate_bps', { required: true, valueAsNumber: true })} />
              </div>
            </div>
            {actionError && <p className="text-sm text-red-600">{actionError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowApply(false)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={form.formState.isSubmitting} className="btn-primary">
                {form.formState.isSubmitting ? <Spinner size="sm" /> : 'Submit Application'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
