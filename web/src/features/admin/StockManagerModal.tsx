/**
 * StockManagerModal — admin-only stock editor for one dealership.
 *
 * Opens from /dealershipadmin's Dealerships table. Lists every model that
 * has (or could have) a row in nex_dealership_stock and lets the admin
 * set the on-hand quantity directly. The dealership owner only ever sees
 * a read-only view of this data inside /dealershipmgmt.
 */
import { useEffect, useMemo, useState } from 'react';
import { FaBoxesStacked, FaArrowRotateRight, FaSeedling } from 'react-icons/fa6';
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

type Status = 'all' | 'out' | 'low' | 'stocked';

export default function StockManagerModal({ dealership, onClose }: Props) {
  const [data, setData]   = useState<ListResp | null>(null);
  const [q, setQ]         = useState('');
  const [cat, setCat]     = useState<string>('all');
  const [status, setStatus] = useState<Status>('all');
  const [seeding, setSeeding] = useState(false);
  const [seedMsg, setSeedMsg] = useState('');

  const reload = async () => {
    const resp = await fetchNui<ListResp>('admin:stock:list', { key: dealership.key });
    if (resp) setData(resp);
  };

  useEffect(() => { reload(); }, []); // eslint-disable-line

  // Derive the category dropdown options from whatever rows came back.
  const categories = useMemo(() => {
    const set = new Set<string>();
    (data?.rows || []).forEach((r) => { if (r.category) set.add(r.category); });
    return Array.from(set).sort();
  }, [data]);

  const filtered = useMemo(() => {
    const rows = data?.rows || [];
    const term = q.trim().toLowerCase();
    const warn = data?.lowStockWarn ?? 3;
    return rows.filter((r) => {
      if (term
        && !r.model.toLowerCase().includes(term)
        && !(r.name || '').toLowerCase().includes(term)
        && !(r.brand || '').toLowerCase().includes(term)
        && !(r.category || '').toLowerCase().includes(term)) return false;
      if (cat !== 'all' && (r.category || '') !== cat) return false;
      if (status === 'out'     && r.stock !== 0) return false;
      if (status === 'low'     && !(r.stock > 0 && r.stock <= warn)) return false;
      if (status === 'stocked' && r.stock <= warn) return false;
      return true;
    });
  }, [data, q, cat, status]);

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

          {/* Filter row */}
          <div className="flex items-center gap-2 flex-wrap">
            <input type="text" placeholder="Filter by name / model / brand"
                   value={q} onChange={(e) => setQ(e.target.value)}
                   className="flex-1 min-w-[200px] bg-black border border-white/15 rounded-md px-3 py-2 text-[13px] font-semibold text-ox-bright placeholder:text-ox-subtle outline-none focus:border-white/40" />
            <select value={cat} onChange={(e) => setCat(e.target.value)}
                    className="bg-black border border-white/15 rounded-md px-2 py-2 text-[12px] font-bold text-ox-bright outline-none focus:border-white/40 capitalize">
              <option value="all">All categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={status} onChange={(e) => setStatus(e.target.value as Status)}
                    className="bg-black border border-white/15 rounded-md px-2 py-2 text-[12px] font-bold text-ox-bright outline-none focus:border-white/40">
              <option value="all">Any stock</option>
              <option value="out">Out</option>
              <option value="low">Low</option>
              <option value="stocked">Stocked</option>
            </select>
            <button type="button" onClick={reload}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-[12px] font-bold text-ox-bright border border-white/15 hover:border-white/40 whitespace-nowrap"
                    title="Reload from server">
              <FaArrowRotateRight size={11} /> Refresh
            </button>
            <button type="button" disabled={seeding} onClick={onSeed}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-[12px] font-bold bg-white/10 text-ox-bright border border-white/15 hover:border-white/40 whitespace-nowrap disabled:opacity-50">
              <FaSeedling size={11} /> {seeding ? 'Seeding…' : 'Seed catalog'}
            </button>
          </div>
          {seedMsg && <span className="text-[11px] font-bold text-ox-subtle animate-fade-in">{seedMsg}</span>}

          <span className="text-[11px] font-bold text-ox-subtle px-1">
            Showing <span className="text-ox-bright">{filtered.length}</span> / {data.rows.length} rows
          </span>

          {!data.applies && (
            <div className="text-[11px] font-medium text-amber-200 bg-amber-500/10 border border-amber-400/30 rounded-md px-3 py-1.5">
              Stock isn't enforced for this dealership (self-service / EnforceOnPublic off).
              Edits still persist for when enforcement is turned on.
            </div>
          )}

          <div className="ox-section-head">
            <span className="ox-section-icon"><FaBoxesStacked size={12} /></span>
            Per-model stock
            <span className="ox-section-sub">Blur the qty cell to save</span>
          </div>

          <div className="ox-table-head grid grid-cols-[2fr_auto_1fr_auto] gap-2">
            <span>Vehicle</span>
            <span>Stock</span>
            <span>Base price</span>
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
                    <input key={r.stock} type="number" min={0} defaultValue={r.stock}
                           onBlur={(e) => onSetQty(r, parseInt(e.target.value, 10) || 0)}
                           className={`w-16 bg-black border rounded-md px-2 py-1 text-[12px] font-mono font-bold tabular-nums outline-none focus:border-white/40 ${
                             out ? 'border-red-400/40 text-red-200'
                             : low ? 'border-amber-400/40 text-amber-200'
                             : 'border-white/15 text-ox-bright'
                           }`} />
                    {out && <span className="ox-pill ox-pill-danger">Out</span>}
                    {low && <span className="ox-pill ox-pill-warn">Low</span>}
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
                className="ox-btn">
          Done
        </button>
      </div>
    </Modal>
  );
}
