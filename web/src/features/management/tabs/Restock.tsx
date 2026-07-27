import { useEffect, useState } from 'react';
import { FaTruckRampBox, FaPlus, FaXmark } from 'react-icons/fa6';
import { useMgmt } from '../ManagementMenu';
import { fetchNui } from '@/utils/fetchNui';
import { t } from '@/locale';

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
  if (abs < 60)    return diff >= 0 ? t('time.in_s', abs) : t('time.just_now');
  if (abs < 3600)  return diff >= 0 ? t('time.in_m', Math.round(abs / 60)) : t('time.m_ago', Math.round(abs / 60));
  if (abs < 86400) return diff >= 0 ? t('time.in_h', Math.round(abs / 3600)) : t('time.h_ago', Math.round(abs / 3600));
  return diff >= 0 ? t('time.in_d', Math.round(abs / 86400)) : t('time.d_ago', Math.round(abs / 86400));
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
    if (!model.trim()) { setErr(t('mgmt.restock.model_required')); return; }
    setBusy(true);
    const ok = await fetchNui<boolean>('mgmt:orders:place', { key: dealershipKey, model: model.trim().toLowerCase(), quantity: qty });
    setBusy(false);
    if (ok) { setModel(''); setQty(1); reload(); }
    else setErr(t('mgmt.restock.failed'));
  };

  const onCancel = async (id: number) => {
    const ok = await fetchNui<boolean>('mgmt:orders:cancel', { key: dealershipKey, id });
    if (ok) reload();
  };

  const COLS = 'grid-cols-[2fr_80px_120px_120px_150px_100px]';

  return (
    <div className="flex flex-col gap-4">
      <div className="ox-section-head">
        <span className="ox-section-icon"><FaTruckRampBox size={13} /></span>
        {t('mgmt.restock.title')}
        <span className="ox-section-sub">{t('mgmt.restock.sub')}</span>
      </div>

      {/* Order form */}
      <div className="ox-card-static flex items-end gap-3 px-4 py-4">
        <div className="flex flex-col gap-1.5 flex-1">
          <span className="ox-label">{t('table.model')}</span>
          <input type="text" value={model} onChange={(e) => setModel(e.target.value)} placeholder="adder"
                 className="ox-input-slim font-mono font-bold" />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="ox-label">{t('table.qty')}</span>
          <input type="number" min={1} value={qty} onChange={(e) => setQty(parseInt(e.target.value, 10) || 1)}
                 className="ox-input-slim !w-24 font-mono font-bold tabular-nums text-center" />
        </div>
        <button type="button" disabled={busy} onClick={onPlace} className="ox-btn-blue">
          <FaPlus size={12} /> {busy ? '…' : t('mgmt.restock.place')}
        </button>
      </div>
      {err && <div className="ox-note-danger animate-fade-in font-bold">{err}</div>}

      <div className="ox-section-head">
        <span className="ox-section-icon"><FaTruckRampBox size={13} /></span>
        {t('mgmt.restock.history')}
        <span className="ox-section-sub">{rows.length} {rows.length === 1 ? t('mgmt.restock.order_one') : t('mgmt.restock.order_many')}</span>
      </div>

      {/* Shared column template so the header sits directly over each row cell. */}
      <div className={`ox-table-head grid ${COLS} gap-3`}>
        <span>{t('table.model')}</span>
        <span className="text-right">{t('table.qty')}</span>
        <span className="text-right">{t('table.cost')}</span>
        <span>{t('table.status')}</span>
        <span>{t('table.eta')}</span>
        <span className="text-right">{t('table.action')}</span>
      </div>

      {rows.length === 0 ? (
        <div className="ox-empty">
          <span className="ox-empty-icon"><FaTruckRampBox size={18} /></span>
          <span className="ox-empty-title">{t('mgmt.restock.empty')}</span>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {rows.map((o) => {
            const ready = o.placed_at + o.delivery_seconds;
            return (
              <div key={o.id} className={`ox-row grid ${COLS}`}>
                <span className="font-mono font-bold text-ox-bright truncate">{o.model}</span>
                <span className="font-mono text-ox-text text-right tabular-nums">{o.quantity}</span>
                <span className="font-mono font-bold text-ox-bright text-right tabular-nums">${fmt(o.cost_total)}</span>
                <span className={`ox-pill w-fit ${
                  o.status === 'pending'   ? 'ox-pill-warn' :
                  o.status === 'fulfilled' ? 'ox-pill-success' :
                  'ox-pill-danger'
                }`}>{t(`status.${o.status}`)}</span>
                <span className="text-[12px] font-mono text-ox-dim truncate">
                  {o.status === 'pending' ? relTime(ready)
                   : o.status === 'fulfilled' && o.fulfilled_at ? t('time.done', relTime(o.fulfilled_at))
                   : '—'}
                </span>
                <div className="flex justify-end">
                  {o.status === 'pending' ? (
                    <button type="button" onClick={() => onCancel(o.id)} className="ox-btn-mini-danger">
                      <FaXmark size={10} /> {t('common.cancel')}
                    </button>
                  ) : <span className="text-[12px] text-ox-dim">—</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
