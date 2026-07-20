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

  return (
    <div className="flex flex-col gap-4 pt-2">
      <div className="ox-section-head">
        <span className="ox-section-icon"><FaTruckRampBox size={12} /></span>
        {t('mgmt.restock.title')}
        <span className="ox-section-sub">{t('mgmt.restock.sub')}</span>
      </div>

      <div className="ox-card p-3 flex items-end gap-2">
        <div className="flex flex-col gap-1 flex-1">
          <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-ox-subtle">{t('table.model')}</span>
          <input type="text" value={model} onChange={(e) => setModel(e.target.value)} placeholder="adder"
                 className="bg-[#25262b] border border-[#373a40] rounded-md px-3 py-2 text-[13px] font-mono font-bold text-ox-bright outline-none focus:border-white/40" />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-bold uppercase tracking-[0.06em] text-ox-subtle">{t('table.qty')}</span>
          <input type="number" min={1} value={qty} onChange={(e) => setQty(parseInt(e.target.value, 10) || 1)}
                 className="w-20 bg-[#25262b] border border-[#373a40] rounded-md px-3 py-2 text-[13px] font-mono font-bold text-ox-bright outline-none focus:border-white/40" />
        </div>
        <button type="button" disabled={busy} onClick={onPlace}
                className="ox-btn-blue">
          <FaPlus size={11} /> {busy ? '…' : t('mgmt.restock.place')}
        </button>
      </div>
      {err && <span className="text-[12px] font-bold text-red-300 animate-fade-in">{err}</span>}

      <div className="ox-section-head">
        <span className="ox-section-icon"><FaTruckRampBox size={12} /></span>
        {t('mgmt.restock.history')}
        <span className="ox-section-sub">{rows.length} {rows.length === 1 ? t('mgmt.restock.order_one') : t('mgmt.restock.order_many')}</span>
      </div>

      {/* Shared column template so the header sits directly over each row cell. */}
      <div className="ox-table-head grid grid-cols-[2fr_70px_110px_110px_130px_90px] gap-3">
        <span>{t('table.model')}</span>
        <span className="text-right">{t('table.qty')}</span>
        <span className="text-right">{t('table.cost')}</span>
        <span>{t('table.status')}</span>
        <span>{t('table.eta')}</span>
        <span className="text-right">{t('table.action')}</span>
      </div>

      <div className="flex flex-col gap-1.5">
        {rows.length === 0 && (
          <span className="text-[13px] text-ox-subtle font-medium px-3 py-6 text-center">{t('mgmt.restock.empty')}</span>
        )}
        {rows.map((o) => {
          const ready = o.placed_at + o.delivery_seconds;
          return (
            <div key={o.id} className="ox-card grid grid-cols-[2fr_70px_110px_110px_130px_90px] gap-3 items-center px-3 py-2 text-[13px]">
              <span className="font-mono font-bold text-ox-bright truncate">{o.model}</span>
              <span className="font-mono text-ox-text text-right tabular-nums">{o.quantity}</span>
              <span className="font-mono font-bold text-ox-bright text-right tabular-nums">${fmt(o.cost_total)}</span>
              <span className={`ox-pill ${
                o.status === 'pending'   ? 'ox-pill-warn' :
                o.status === 'fulfilled' ? 'ox-pill-success' :
                'ox-pill-danger'
              }`}>{t(`status.${o.status}`)}</span>
              <span className="text-[11px] font-mono text-ox-subtle truncate">
                {o.status === 'pending' ? relTime(ready)
                 : o.status === 'fulfilled' && o.fulfilled_at ? t('time.done', relTime(o.fulfilled_at))
                 : '—'}
              </span>
              <div className="flex justify-end">
                {o.status === 'pending' ? (
                  <button type="button" onClick={() => onCancel(o.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-red-500/15 border border-red-400/40 text-red-200 hover:bg-red-500/25 whitespace-nowrap">
                    <FaXmark size={10} /> {t('common.cancel')}
                  </button>
                ) : <span className="text-[11px] text-ox-subtle">—</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
