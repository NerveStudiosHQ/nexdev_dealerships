import { useEffect, useMemo, useState } from 'react';
import { FaBoxesStacked, FaArrowRotateRight } from 'react-icons/fa6';
import { useMgmt } from '../ManagementMenu';
import { fetchNui } from '@/utils/fetchNui';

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

interface OrderRow {
  id: number;
  model: string;
  quantity: number;
  status: 'pending' | 'fulfilled' | 'cancelled';
}

const fmt = (n: number) => n.toLocaleString('en-US');

type Status = 'all' | 'out' | 'low' | 'stocked';

export default function Stock() {
  const { dealershipKey } = useMgmt();
  const [data, setData]     = useState<ListResp | null>(null);
  const [q, setQ]           = useState('');
  const [cat, setCat]       = useState<string>('all');
  const [status, setStatus] = useState<Status>('all');
  const [pendingByModel, setPendingByModel] = useState<Record<string, number>>({});

  const reload = async () => {
    const [stockResp, ordersResp] = await Promise.all([
      fetchNui<ListResp>('mgmt:stock:list', { key: dealershipKey }),
      fetchNui<OrderRow[]>('mgmt:orders:list', { key: dealershipKey }),
    ]);
    if (stockResp) setData(stockResp);
    if (Array.isArray(ordersResp)) {
      const agg: Record<string, number> = {};
      for (const o of ordersResp) {
        if (o.status === 'pending') agg[o.model] = (agg[o.model] || 0) + (o.quantity || 0);
      }
      setPendingByModel(agg);
    }
  };

  useEffect(() => { if (dealershipKey) reload(); }, [dealershipKey]); // eslint-disable-line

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

  if (!data) return null;

  const onSetPrice = async (r: StockRow, price: number | null) => {
    const ok = await fetchNui<boolean>('mgmt:stock:setPriceOverride', { key: dealershipKey, model: r.model, price });
    if (ok) reload();
  };

  return (
    <div className="flex flex-col gap-3 pt-2">
      <div className="ox-section-head">
        <span className="ox-section-icon"><FaBoxesStacked size={12} /></span>
        Inventory on hand
        <span className="ox-section-sub">
          Live stock + price overrides
        </span>
      </div>

      {!data.applies && (
        <div className="text-[12px] font-medium text-blue-200 bg-blue-500/10 border border-blue-400/30 rounded-md px-3 py-2">
          Stock isn't enforced for this dealership (config: <code>EnforceOnPublic</code> off, or this lot is self-service).
        </div>
      )}

      <div className="text-[12px] font-medium text-amber-200 bg-amber-500/10 border border-amber-400/30 rounded-md px-3 py-2">
        Place a <b>Restock</b> order to add inventory — the cost is debited from your society account.
      </div>

      {/* Filter row */}
      <div className="flex items-center gap-2 flex-wrap">
        <input type="text" placeholder="Filter by name / model / brand"
               value={q} onChange={(e) => setQ(e.target.value)}
               className="flex-1 min-w-[220px] bg-black border border-white/15 rounded-md px-3 py-2 text-[13px] font-semibold text-ox-bright placeholder:text-ox-subtle outline-none focus:border-white/40" />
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
                title="Reload stock + pending orders">
          <FaArrowRotateRight size={11} /> Refresh
        </button>
      </div>

      <span className="text-[11px] font-bold text-ox-subtle px-1">
        Showing <span className="text-ox-bright">{filtered.length}</span> / {data.rows.length} rows
      </span>

      <div className="ox-table-head grid grid-cols-[2fr_1fr_1fr_1fr] gap-2">
        <span>Vehicle</span>
        <span>Stock</span>
        <span>Base price</span>
        <span>Price override</span>
      </div>

      {filtered.length === 0 && (
        <div className="text-[13px] text-ox-subtle font-medium px-3 py-6 text-center">
          {data.rows.length === 0
            ? 'No stock entries yet. They\'ll appear here as you place restock orders.'
            : 'No matches for the current filters.'}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        {filtered.map((r) => {
          const low = r.stock <= data.lowStockWarn && r.stock > 0;
          const out = r.stock === 0;
          return (
            <div key={r.model} className="ox-card grid grid-cols-[2fr_1fr_1fr_1fr] gap-2 items-center px-3 py-2 text-[13px]">
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-ox-bright truncate">{r.name || r.model}</span>
                <span className="text-[10px] font-mono text-ox-subtle truncate">{r.model} · {r.category || '-'}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className={`w-12 inline-block text-right font-mono font-bold tabular-nums text-[13px] ${
                  out ? 'text-red-200'
                  : low ? 'text-amber-200'
                  : 'text-ox-bright'
                }`}>{fmt(r.stock)}</span>
                {out && <span className="ox-pill ox-pill-danger">Out</span>}
                {low && <span className="ox-pill ox-pill-warn">Low</span>}
                {pendingByModel[r.model] > 0 && (
                  <span className="ox-pill ox-pill-info"
                        title={`${pendingByModel[r.model]} unit(s) on the way`}>
                    +{pendingByModel[r.model]}
                  </span>
                )}
              </div>
              <span className="font-mono text-ox-text">${fmt(r.basePrice || 0)}</span>
              <input type="number" min={0} defaultValue={r.price_override || ''}
                     placeholder="(use base)"
                     onBlur={(e) => {
                       const v = parseInt(e.target.value, 10);
                       onSetPrice(r, isNaN(v) || v <= 0 ? null : v);
                     }}
                     className="w-24 bg-black border border-white/15 rounded-md px-2 py-1 text-[12px] font-mono text-ox-bright outline-none placeholder:text-ox-subtle/50" />
            </div>
          );
        })}
      </div>
    </div>
  );
}
