/**
 * StockManagerModal — admin-only stock editor for one dealership.
 *
 * Opens from /dealershipadmin's Dealerships table. Lists every model that
 * has (or could have) a row in nexdev_dealership_stock and lets the admin
 * set the on-hand quantity directly. The dealership owner only ever sees
 * a read-only view of this data inside /dealershipmgmt.
 */
import { useEffect, useMemo, useState } from 'react';
import { FaBoxesStacked, FaArrowRotateRight, FaMagnifyingGlass, FaSeedling } from 'react-icons/fa6';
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
    <Modal onClose={onClose} title={t('admin.stock_title', dealership.name || dealership.key)} subtitle={t('admin.stock_subtitle')} wide>
      {!data && <span className="text-[14px] text-ox-subtle">{t('common.loading')}</span>}

      {data && (
        <>
          <div className="ox-note">{t('admin.stock_intro', dealership.key)}</div>

          {/* Filter row */}
          <div className="ox-well flex items-center gap-2.5 flex-wrap px-3 py-3">
            <div className="relative flex-1 min-w-[220px]">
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
                    title={t('admin.reload_title')}>
              <FaArrowRotateRight size={11} /> {t('common.refresh')}
            </button>
            <button type="button" disabled={seeding} onClick={onSeed} className="ox-btn-slim">
              <FaSeedling size={11} /> {seeding ? t('admin.seeding') : t('admin.seed')}
            </button>
          </div>
          {seedMsg && <div className="ox-note-success animate-fade-in font-bold">{seedMsg}</div>}

          {!data.applies && (
            <div className="ox-note-warn">{t('admin.stock_not_enforced')}</div>
          )}

          <div className="ox-section-head">
            <span className="ox-section-icon"><FaBoxesStacked size={13} /></span>
            {t('admin.per_model')}
            <span className="ox-section-sub">
              {t('common.showing_rows', filtered.length, data.rows.length)}
            </span>
          </div>
          <span className="ox-hint -mt-2">{t('admin.blur_hint')}</span>

          <div className="ox-table-head grid grid-cols-[2fr_140px_1fr_110px] gap-3">
            <span>{t('table.vehicle')}</span>
            <span>{t('table.stock')}</span>
            <span>{t('table.base_price')}</span>
            <span className="text-right">{t('table.override')}</span>
          </div>

          {filtered.length === 0 ? (
            <div className="ox-empty">
              <span className="ox-empty-icon"><FaBoxesStacked size={17} /></span>
              <span className="ox-empty-title">
                {data.rows.length === 0 ? t('admin.stock_empty') : t('admin.no_match_filter')}
              </span>
            </div>
          ) : (
            <div className="ox-stack gap-1.5 max-h-[460px] overflow-y-auto pr-1 -mr-1">
              {filtered.map((r) => {
                const low = r.stock <= data.lowStockWarn && r.stock > 0;
                const out = r.stock === 0;
                return (
                  <div key={r.model}
                       className={`ox-row grid grid-cols-[2fr_140px_1fr_110px] ${out ? 'is-danger' : ''}`}>
                    <div className="flex flex-col min-w-0">
                      <span className="font-bold text-ox-bright truncate">{r.name || r.model}</span>
                      <span className="text-[11.5px] font-mono text-ox-dim truncate">
                        {r.model} · {r.category || '—'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input key={r.stock} type="number" min={0} defaultValue={r.stock}
                             onBlur={(e) => onSetQty(r, parseInt(e.target.value, 10) || 0)}
                             className={`ox-input-cell w-[64px] ${
                               out ? '!border-red-400/45 !text-red-300'
                               : low ? '!border-amber-400/45 !text-amber-300'
                               : ''
                             }`} />
                      {out && <span className="ox-pill ox-pill-danger">{t('status.out')}</span>}
                      {low && <span className="ox-pill ox-pill-warn">{t('status.low')}</span>}
                    </div>
                    <span className="font-mono text-ox-muted tabular-nums">${fmt(r.basePrice || 0)}</span>
                    <span className="font-mono text-ox-text text-[13px] whitespace-nowrap text-right tabular-nums">
                      {r.price_override ? `$${fmt(r.price_override)}` : <span className="text-ox-dim">—</span>}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      <div className="flex justify-end pt-1">
        <button type="button" onClick={onClose} className="ox-btn">
          {t('common.done')}
        </button>
      </div>
    </Modal>
  );
}
