/**
 * StockManagerModal — admin-only stock editor for one dealership.
 *
 * Opens from /dealershipadmin's Dealerships table. Lists every model that
 * has (or could have) a row in nex_dealership_stock and lets the admin
 * set the on-hand quantity directly. The dealership owner only ever sees
 * a read-only view of this data inside /dealershipmgmt.
 */
import { useEffect, useMemo, useState } from 'react';
import { fetchNui } from '@/utils/fetchNui';
import { Modal } from './AddVehicleModal';
import type { AdminDealershipRow } from '@/types';

interface StockRow {
  dealership_key: string;
  model: string;
  stock: number;
  price_override: number | null;
  name?: string;
  brand?: string;
  basePrice?: number;
  category?: string;
}

interface ListResp {
  rows: StockRow[];
  applies: boolean;
  lowStockWarn: number;
}

interface Props {
  dealership: AdminDealershipRow;
  onClose: () => void;
}

const fmt = (n: number) => n.toLocaleString('en-US');

export default function StockManagerModal({ dealership, onClose }: Props) {
  const [data, setData]   = useState<ListResp | null>(null);
  const [q, setQ]         = useState('');
  const [seeding, setSeeding] = useState(false);
  const [seedMsg, setSeedMsg] = useState('');

  const reload = async () => {
    const resp = await fetchNui<ListResp>('admin:stock:list', { key: dealership.key });
    if (resp) setData(resp);
  };

  useEffect(() => { reload(); }, []); // eslint-disable-line

  const filtered = useMemo(() => {
    const rows = data?.rows || [];
    const term = q.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((r) =>
      r.model.toLowerCase().includes(term)
      || (r.name || '').toLowerCase().includes(term)
      || (r.brand || '').toLowerCase().includes(term)
      || (r.category || '').toLowerCase().includes(term),
    );
  }, [data, q]);

  const onSetQty = async (r: StockRow, qty: number) => {
    const ok = await fetchNui<boolean>('admin:stock:setQty',
      { key: dealership.key, model: r.model, qty });
    if (ok) reload();
  };

  const onSeed = async () => {
    setSeeding(true); setSeedMsg('');
    const seeded = await fetchNui<number>('admin:stock:seed', { key: dealership.key });
    setSeeding(false);
    setSeedMsg(typeof seeded === 'number'
      ? `Seeded ${seeded} model${seeded === 1 ? '' : 's'} at stock 0.`
      : 'Seed failed.');
    await reload();
  };

  return (
    <Modal onClose={onClose} title={`Stock — ${dealership.name || dealership.key}`} wide>
      {!data && <span className="text-[13px] text-ox-subtle">Loading…</span>}

      {data && (
        <>
          <div className="text-[12px] font-medium text-blue-200 bg-blue-500/10 border border-blue-400/30 rounded-md px-3 py-2 leading-snug">
            Admin override for <span className="font-mono font-bold">{dealership.key}</span>. Changing the quantity
            here is immediate and bypasses the restock cost. Use <b>Seed catalog</b> to insert one stock row
            for every catalog model whose category this dealership sells.
          </div>

          <div className="flex items-center gap-2">
            <input type="text" placeholder="Filter by name / model / category"
                   value={q} onChange={(e) => setQ(e.target.value)}
                   className="flex-1 bg-black border border-white/15 rounded-md px-3 py-2 text-[13px] font-semibold text-ox-bright placeholder:text-ox-subtle outline-none focus:border-white/40" />
            <button type="button" disabled={seeding} onClick={onSeed}
                    className="px-3 py-2 rounded-md text-[12px] font-bold bg-white/10 text-ox-bright border border-white/15 hover:border-white/40 whitespace-nowrap">
              {seeding ? 'Seeding…' : 'Seed catalog'}
            </button>
          </div>
          {seedMsg && <span className="text-[11px] font-bold text-ox-subtle">{seedMsg}</span>}

          {!data.applies && (
            <div className="text-[11px] font-medium text-amber-200 bg-amber-500/10 border border-amber-400/30 rounded-md px-3 py-1.5">
              Stock isn't enforced for this dealership (self-service / EnforceOnPublic off).
              Edits still persist for when enforcement is turned on.
            </div>
          )}

          <div className="grid grid-cols-[2fr_auto_1fr_auto] gap-2 text-[11px] font-bold text-ox-subtle px-2">
            <span>Vehicle</span>
            <span>Stock</span>
            <span>Base Price</span>
            <span>Override</span>
          </div>

          <div className="flex flex-col gap-1.5 max-h-[440px] overflow-y-auto pr-1 -mr-1">
            {filtered.length === 0 && (
              <span className="text-[13px] text-ox-subtle font-medium px-3 py-6 text-center">
                {data.rows.length === 0
                  ? 'No stock rows yet. Click "Seed catalog" to bootstrap from the vehicle catalog.'
                  : 'No matches for that filter.'}
              </span>
            )}
            {filtered.map((r) => {
              const low = r.stock <= data.lowStockWarn && r.stock > 0;
              const out = r.stock === 0;
              return (
                <div key={r.model}
                     className="ox-card grid grid-cols-[2fr_auto_1fr_auto] gap-2 items-center px-3 py-2 text-[13px]">
                  <div className="flex flex-col min-w-0">
                    <span className="font-bold text-ox-bright truncate">{r.name || r.model}</span>
                    <span className="text-[10px] font-mono text-ox-subtle truncate">
                      {r.model} · {r.category || '-'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input type="number" min={0} defaultValue={r.stock}
                           onBlur={(e) => onSetQty(r, parseInt(e.target.value, 10) || 0)}
                           className={`w-16 bg-black border rounded-md px-2 py-1 text-[12px] font-mono font-bold tabular-nums outline-none focus:border-white/40 ${
                             out ? 'border-red-400/40 text-red-200'
                             : low ? 'border-amber-400/40 text-amber-200'
                             : 'border-white/15 text-ox-bright'
                           }`} />
                    {out && <span className="text-[10px] font-bold text-red-300">OUT</span>}
                    {low && <span className="text-[10px] font-bold text-amber-300">LOW</span>}
                  </div>
                  <span className="font-mono text-ox-text">${fmt(r.basePrice || 0)}</span>
                  <span className="font-mono text-ox-subtle text-[12px] whitespace-nowrap">
                    {r.price_override ? `$${fmt(r.price_override)}` : '—'}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}

      <div className="flex justify-end pt-1">
        <button type="button" onClick={onClose}
                className="px-3 py-2 rounded-md text-[13px] font-bold text-ox-text border border-white/15 hover:border-white/40 transition-colors">
          Done
        </button>
      </div>
    </Modal>
  );
}
