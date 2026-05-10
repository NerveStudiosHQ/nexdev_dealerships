import { useEffect, useState } from 'react';
import { useMgmt } from '../ManagementMenu';
import { fetchNui } from '@/utils/fetchNui';

interface Order {
  id: number;
  model: string;
  quantity: number;
  cost_total: number;
  placed_by: string;
  placed_at: number;
  delivery_seconds: number;
  fulfilled_at: number | null;
  status: 'pending' | 'fulfilled' | 'cancelled';
}

const fmt = (n: number) => n.toLocaleString('en-US');

function relTime(ts: number) {
  const diff = ts - Math.floor(Date.now() / 1000);
  const abs = Math.abs(diff);
  if (abs < 60)    return diff >= 0 ? `in ${abs}s` : 'just now';
  if (abs < 3600)  return diff >= 0 ? `in ${Math.round(abs / 60)}m` : `${Math.round(abs / 60)}m ago`;
  if (abs < 86400) return diff >= 0 ? `in ${Math.round(abs / 3600)}h` : `${Math.round(abs / 3600)}h ago`;
  return diff >= 0 ? `in ${Math.round(abs / 86400)}d` : `${Math.round(abs / 86400)}d ago`;
}

export default function Restock() {
  const { dealershipKey } = useMgmt();
  const [rows, setRows]   = useState<Order[]>([]);
  const [model, setModel] = useState('');
  const [qty, setQty]     = useState(1);
  const [busy, setBusy]   = useState(false);
  const [err, setErr]     = useState('');

  const reload = async () => {
    const r = await fetchNui<Order[]>('mgmt:orders:list', { key: dealershipKey });
    setRows(r || []);
  };

  useEffect(() => { if (dealershipKey) reload(); }, [dealershipKey]); // eslint-disable-line

  const onPlace = async () => {
    setErr('');
    if (!model.trim()) { setErr('Model required.'); return; }
    setBusy(true);
    const ok = await fetchNui<boolean>('mgmt:orders:place', { key: dealershipKey, model: model.trim().toLowerCase(), quantity: qty });
    setBusy(false);
    if (ok) { setModel(''); setQty(1); reload(); }
    else setErr('Order failed (insufficient balance or unknown model?).');
  };

  const onCancel = async (id: number) => {
    const ok = await fetchNui<boolean>('mgmt:orders:cancel', { key: dealershipKey, id });
    if (ok) reload();
  };

  return (
    <div className="flex flex-col gap-4 pt-2">
      <div className="ox-card p-3 flex items-end gap-2">
        <div className="flex flex-col gap-1 flex-1">
          <span className="text-[11px] font-bold text-ox-subtle">Model</span>
          <input type="text" value={model} onChange={(e) => setModel(e.target.value)} placeholder="adder"
                 className="bg-black border border-white/15 rounded-md px-3 py-2 text-[13px] font-mono font-bold text-ox-bright outline-none focus:border-white/40" />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-bold text-ox-subtle">Qty</span>
          <input type="number" min={1} value={qty} onChange={(e) => setQty(parseInt(e.target.value, 10) || 1)}
                 className="w-20 bg-black border border-white/15 rounded-md px-3 py-2 text-[13px] font-mono font-bold text-ox-bright outline-none focus:border-white/40" />
        </div>
        <button type="button" disabled={busy} onClick={onPlace}
                className="px-4 py-2 rounded-md text-[13px] font-bold bg-blue-500 hover:bg-blue-400 text-white">
          {busy ? '…' : 'Place order'}
        </button>
      </div>
      {err && <span className="text-[12px] font-bold text-red-300">{err}</span>}

      <div className="grid grid-cols-[1fr_auto_auto_auto_auto_auto] gap-2 text-[11px] font-bold text-ox-subtle px-2">
        <span>Model</span>
        <span>Qty</span>
        <span>Cost</span>
        <span>Status</span>
        <span>ETA</span>
        <span></span>
      </div>

      <div className="flex flex-col gap-1.5">
        {rows.length === 0 && (
          <span className="text-[13px] text-ox-subtle font-medium px-3 py-6 text-center">No restock orders.</span>
        )}
        {rows.map((o) => {
          const ready = o.placed_at + o.delivery_seconds;
          return (
            <div key={o.id} className="ox-card grid grid-cols-[1fr_auto_auto_auto_auto_auto] gap-2 items-center px-3 py-2 text-[13px]">
              <span className="font-mono font-bold text-ox-bright truncate">{o.model}</span>
              <span className="font-mono text-ox-text">{o.quantity}</span>
              <span className="font-mono font-bold text-ox-bright">${fmt(o.cost_total)}</span>
              <span className={`text-[11px] font-bold uppercase ${
                o.status === 'pending'   ? 'text-amber-300' :
                o.status === 'fulfilled' ? 'text-emerald-300' :
                'text-red-300'
              }`}>{o.status}</span>
              <span className="text-[11px] font-mono text-ox-subtle">
                {o.status === 'pending' ? relTime(ready)
                 : o.status === 'fulfilled' && o.fulfilled_at ? `done ${relTime(o.fulfilled_at)}`
                 : '—'}
              </span>
              {o.status === 'pending' ? (
                <button type="button" onClick={() => onCancel(o.id)}
                        className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-red-500/15 border border-red-400/40 text-red-200 hover:bg-red-500/25">
                  Cancel
                </button>
              ) : <span />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
