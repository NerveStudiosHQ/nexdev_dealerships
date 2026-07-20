/**
 * StockManagerModal — admin-only stock editor for one dealership.
 *
 * Opens from /dealershipadmin's Dealerships table. Lists every model that
 * has (or could have) a row in nexdev_dealership_stock and lets the admin
 * set the on-hand quantity directly. The dealership owner only ever sees
 * a read-only view of this data inside /dealershipmgmt.
 */
import { useEffect, useMemo, useState } from 'react';
import { FaBoxesStacked, FaArrowRotateRight, FaSeedling } from 'react-icons/fa6';
import { fetchNui } from '@/utils/fetchNui';
import { Modal } from './AddVehicleModal';
import Select from '@/components/Select';
import { t } from '@/locale';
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
      ? (seeded === 1 ? t('admin.seeded_one', seeded) : t('admin.seeded_many', seeded))
      : t('admin.seed_failed'));
    await reload();
  };

  return (
    <Modal onClose={onClose} title={t('admin.stock_title', dealership.name || dealership.key)} wide>
      {!data && <span className="text-[13px] text-ox-subtle">{t('common.loading')}</span>}

      {data && (
        <>
          <div className="text-[12px] font-medium text-ox-subtle bg-[#25262b] border border-[#2c2e33] rounded-md px-3 py-2 leading-snug">
            {t('admin.stock_intro', dealership.key)}
          </div>

          {/* Filter row */}
          <div className="flex items-center gap-2 flex-wrap">
            <input type="text" placeholder={t('mgmt.stock.filter_ph')}
                   value={q} onChange={(e) => setQ(e.target.value)}
                   className="flex-1 min-w-[200px] bg-[#25262b] border border-[#373a40] rounded-md px-3 py-2 text-[13px] font-semibold text-ox-bright placeholder:text-ox-subtle outline-none focus:border-white/40" />
            <Select
              size="sm" capitalize className="font-bold"
              value={cat} onChange={setCat}
              aria-label={t('filter.by_category')}
              options={[{ value: 'all', label: t('filter.all_categories') },
                        ...categories.map((c) => ({ value: c, label: c }))]}
            />
            <Select<Status>
              size="sm" className="font-bold"
              value={status} onChange={setStatus}
              aria-label={t('filter.by_stock')}
              options={[
                { value: 'all', label: t('filter.any_stock') },
                { value: 'out', label: t('status.out') },
                { value: 'low', label: t('status.low') },
                { value: 'stocked', label: t('filter.stocked') },
              ]}
            />
            <button type="button" onClick={reload}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-[12px] font-bold text-ox-bright border border-[#373a40] hover:border-white/40 whitespace-nowrap"
                    title={t('admin.reload_title')}>
              <FaArrowRotateRight size={11} /> {t('common.refresh')}
            </button>
            <button type="button" disabled={seeding} onClick={onSeed}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-[12px] font-bold bg-[#2c2e33] text-ox-bright border border-[#373a40] hover:border-white/40 whitespace-nowrap disabled:opacity-50">
              <FaSeedling size={11} /> {seeding ? t('admin.seeding') : t('admin.seed')}
            </button>
          </div>
          {seedMsg && <span className="text-[11px] font-bold text-ox-subtle animate-fade-in">{seedMsg}</span>}

          <span className="text-[11px] font-bold text-ox-subtle px-1">
            {t('common.showing_rows', filtered.length, data.rows.length)}
          </span>

          {!data.applies && (
            <div className="text-[11px] font-medium text-amber-200 bg-amber-500/10 border border-amber-400/30 rounded-md px-3 py-1.5">
              {t('admin.stock_not_enforced')}
            </div>
          )}

          <div className="ox-section-head">
            <span className="ox-section-icon"><FaBoxesStacked size={12} /></span>
            {t('admin.per_model')}
            <span className="ox-section-sub">{t('admin.blur_hint')}</span>
          </div>

          <div className="ox-table-head grid grid-cols-[2fr_auto_1fr_auto] gap-2">
            <span>{t('table.vehicle')}</span>
            <span>{t('table.stock')}</span>
            <span>{t('table.base_price')}</span>
            <span>{t('table.override')}</span>
          </div>

          <div className="flex flex-col gap-1.5 max-h-[440px] overflow-y-auto pr-1 -mr-1">
            {filtered.length === 0 && (
              <span className="text-[13px] text-ox-subtle font-medium px-3 py-6 text-center">
                {data.rows.length === 0
                  ? t('admin.stock_empty')
                  : t('admin.no_match_filter')}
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
                           className={`w-16 bg-[#25262b] border rounded-md px-2 py-1 text-[12px] font-mono font-bold tabular-nums outline-none focus:border-white/40 ${
                             out ? 'border-red-400/40 text-red-200'
                             : low ? 'border-amber-400/40 text-amber-200'
                             : 'border-[#373a40] text-ox-bright'
                           }`} />
                    {out && <span className="ox-pill ox-pill-danger">{t('status.out')}</span>}
                    {low && <span className="ox-pill ox-pill-warn">{t('status.low')}</span>}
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
          {t('common.done')}
        </button>
      </div>
    </Modal>
  );
}
