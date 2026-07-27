import { useEffect, useMemo, useState } from 'react';
import { FaBoxesStacked, FaArrowRotateRight, FaMagnifyingGlass } from 'react-icons/fa6';
import { useMgmt } from '../ManagementMenu';
import { fetchNui } from '@/utils/fetchNui';
import Select from '@/components/Select';
import { t } from '@/locale';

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

  const COLS = 'grid-cols-[2.2fr_1.3fr_1fr_150px]';

  return (
    <div className="flex flex-col gap-4">
      <div className="ox-section-head">
        <span className="ox-section-icon"><FaBoxesStacked size={13} /></span>
        {t('mgmt.stock.title')}
        <span className="ox-section-sub">
          {t('mgmt.stock.sub')}
        </span>
      </div>

      <div className="flex flex-col gap-2">
        {!data.applies && (
          <div className="ox-note">{t('mgmt.stock.not_enforced')}</div>
        )}
        <div className="ox-note-warn">{t('mgmt.stock.restock_note')}</div>
      </div>

      {/* Filter row */}
      <div className="ox-well flex items-center gap-2.5 flex-wrap px-3 py-3">
        <div className="relative flex-1 min-w-[240px]">
          <FaMagnifyingGlass size={12}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-ox-dim" />
          <input type="text" placeholder={t('mgmt.stock.filter_ph')}
                 value={q} onChange={(e) => setQ(e.target.value)}
                 className="ox-input-slim !pl-9" />
        </div>
        <Select
          size="md" capitalize className="font-bold"
          value={cat} onChange={setCat}
          aria-label={t('filter.by_category')}
          options={[{ value: 'all', label: t('filter.all_categories') },
                    ...categories.map((c) => ({ value: c, label: c }))]}
        />
        <Select<Status>
          size="md" className="font-bold"
          value={status} onChange={setStatus}
          aria-label={t('filter.by_stock')}
          options={[
            { value: 'all', label: t('filter.any_stock') },
            { value: 'out', label: t('status.out') },
            { value: 'low', label: t('status.low') },
            { value: 'stocked', label: t('filter.stocked') },
          ]}
        />
        <button type="button" onClick={reload} className="ox-btn-slim"
                title={t('mgmt.stock.reload_title')}>
          <FaArrowRotateRight size={11} /> {t('common.refresh')}
        </button>
        <span className="ox-divider-v my-1" />
        <span className="text-[12px] font-bold text-ox-dim whitespace-nowrap">
          {t('common.showing_rows', filtered.length, data.rows.length)}
        </span>
      </div>

      <div className={`ox-table-head grid ${COLS} gap-3`}>
        <span>{t('table.vehicle')}</span>
        <span>{t('table.stock')}</span>
        <span>{t('table.base_price')}</span>
        <span className="text-right">{t('table.price_override')}</span>
      </div>

      {filtered.length === 0 ? (
        <div className="ox-empty">
          <span className="ox-empty-icon"><FaBoxesStacked size={18} /></span>
          <span className="ox-empty-title">
            {data.rows.length === 0 ? t('mgmt.stock.empty_seed') : t('common.no_matches')}
          </span>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {filtered.map((r) => {
            const low = r.stock <= data.lowStockWarn && r.stock > 0;
            const out = r.stock === 0;
            return (
              <div key={r.model}
                   className={`ox-row grid ${COLS} ${out ? 'is-danger' : ''}`}>
                <div className="flex flex-col min-w-0">
                  <span className="font-bold text-ox-bright truncate">{r.name || r.model}</span>
                  <span className="text-[11.5px] font-mono text-ox-dim truncate">{r.model} · {r.category || '—'}</span>
                </div>
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-11 inline-block text-right font-mono font-bold tabular-nums text-[15px] ${
                    out ? 'text-red-300'
                    : low ? 'text-amber-300'
                    : 'text-ox-bright'
                  }`}>{fmt(r.stock)}</span>
                  {out && <span className="ox-pill ox-pill-danger">{t('status.out')}</span>}
                  {low && <span className="ox-pill ox-pill-warn">{t('status.low')}</span>}
                  {pendingByModel[r.model] > 0 && (
                    <span className="ox-pill ox-pill-info"
                          title={t('mgmt.stock.on_the_way', pendingByModel[r.model])}>
                      +{pendingByModel[r.model]}
                    </span>
                  )}
                </div>
                <span className="font-mono text-ox-muted tabular-nums">${fmt(r.basePrice || 0)}</span>
                <div className="flex justify-end">
                  <input type="number" min={0} defaultValue={r.price_override || ''}
                         placeholder={t('mgmt.stock.use_base_ph')}
                         onBlur={(e) => {
                           const v = parseInt(e.target.value, 10);
                           onSetPrice(r, isNaN(v) || v <= 0 ? null : v);
                         }}
                         className="ox-input-cell w-[130px]" />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
