'use client';

import { useEffect, useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { TopBar } from '@/components/layout/TopBar';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import { inventoryApi, getErrorMessage } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { InventoryItem, CreateInventoryItemDto } from '@/types';

interface TokenizeForm {
  amount: number;
}

export default function InventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [tokenizeTarget, setTokenizeTarget] = useState<InventoryItem | null>(null);
  const [actionError, setActionError] = useState('');

  const createForm = useForm<CreateInventoryItemDto>();
  const tokenizeForm = useForm<TokenizeForm>();

  const load = useCallback(async () => {
    try {
      const data = await inventoryApi.list();
      setItems(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async (data: CreateInventoryItemDto) => {
    setActionError('');
    try {
      const item = await inventoryApi.create(data);
      setItems((prev) => [item, ...prev]);
      setShowCreate(false);
      createForm.reset();
    } catch (err) {
      setActionError(getErrorMessage(err));
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this inventory item?')) return;
    try {
      await inventoryApi.delete(id);
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch (err) {
      alert(getErrorMessage(err));
    }
  };

  const handleTokenize = async (data: TokenizeForm) => {
    if (!tokenizeTarget) return;
    setActionError('');
    try {
      const { item } = await inventoryApi.tokenize(tokenizeTarget.id, data.amount);
      setItems((prev) => prev.map((i) => (i.id === item.id ? item : i)));
      setTokenizeTarget(null);
      tokenizeForm.reset();
    } catch (err) {
      setActionError(getErrorMessage(err));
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
        title="Inventory"
        subtitle="Manage and tokenize your stock"
        action={
          <button onClick={() => setShowCreate(true)} className="btn-primary">
            + Add Item
          </button>
        }
      />

      <div className="p-6">
        {error && (
          <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>
        )}

        {items.length === 0 ? (
          <EmptyState
            icon="📦"
            title="No inventory items"
            description="Add your first inventory item to get started with tokenization and financing."
            action={
              <button onClick={() => setShowCreate(true)} className="btn-primary">
                Add Item
              </button>
            }
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  {['Name', 'SKU', 'Qty', 'Unit Value', 'Total Value', 'Status', 'Added', ''].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wide">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-sm font-medium text-slate-900">{item.name}</td>
                    <td className="px-4 py-3 text-sm text-slate-500 font-mono">{item.sku}</td>
                    <td className="px-4 py-3 text-sm text-slate-700">{item.quantity}</td>
                    <td className="px-4 py-3 text-sm text-slate-700">{formatCurrency(item.unit_value)}</td>
                    <td className="px-4 py-3 text-sm font-medium text-slate-900">{formatCurrency(item.total_value)}</td>
                    <td className="px-4 py-3">
                      {item.is_tokenized ? (
                        <span className="badge badge-green">Tokenized</span>
                      ) : (
                        <span className="badge badge-slate">Not tokenized</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">{formatDate(item.created_at)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {!item.is_tokenized && (
                          <button
                            onClick={() => { setTokenizeTarget(item); setActionError(''); }}
                            className="text-xs text-brand-600 hover:text-brand-800 font-medium"
                          >
                            Tokenize
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="text-xs text-red-500 hover:text-red-700"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create modal */}
      <Modal open={showCreate} onClose={() => { setShowCreate(false); setActionError(''); createForm.reset(); }} title="Add Inventory Item">
        <form onSubmit={createForm.handleSubmit(handleCreate)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Name</label>
              <input className="input" {...createForm.register('name', { required: true })} />
            </div>
            <div>
              <label className="label">SKU</label>
              <input className="input" {...createForm.register('sku', { required: true })} />
            </div>
          </div>
          <div>
            <label className="label">Description</label>
            <textarea className="input" rows={2} {...createForm.register('description')} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Quantity</label>
              <input type="number" min={1} className="input" {...createForm.register('quantity', { required: true, valueAsNumber: true })} />
            </div>
            <div>
              <label className="label">Unit Value (USD)</label>
              <input type="number" min={0} step="0.01" className="input" {...createForm.register('unit_value', { required: true, valueAsNumber: true })} />
            </div>
          </div>
          {actionError && <p className="text-sm text-red-600">{actionError}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={createForm.formState.isSubmitting} className="btn-primary">
              {createForm.formState.isSubmitting ? <Spinner size="sm" /> : 'Add Item'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Tokenize modal */}
      <Modal open={!!tokenizeTarget} onClose={() => { setTokenizeTarget(null); setActionError(''); tokenizeForm.reset(); }} title={`Tokenize: ${tokenizeTarget?.name}`}>
        <div className="mb-4 rounded-lg bg-blue-50 p-3 text-sm text-blue-700">
          This will mint on-chain tokens representing your inventory as collateral on the Stellar network.
        </div>
        <form onSubmit={tokenizeForm.handleSubmit(handleTokenize)} className="space-y-4">
          <div>
            <label className="label">Token Amount</label>
            <input
              type="number"
              min={1}
              max={tokenizeTarget?.quantity}
              className="input"
              {...tokenizeForm.register('amount', { required: true, valueAsNumber: true })}
            />
            <p className="mt-1 text-xs text-slate-500">Max: {tokenizeTarget?.quantity} units</p>
          </div>
          {actionError && <p className="text-sm text-red-600">{actionError}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTokenizeTarget(null)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={tokenizeForm.formState.isSubmitting} className="btn-primary">
              {tokenizeForm.formState.isSubmitting ? <Spinner size="sm" /> : 'Tokenize'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
