import { useEffect, useState } from 'react';
import { FaFileInvoiceDollar, FaArrowRotateRight, FaCarBurst } from 'react-icons/fa6';
import { useMgmt } from '../ManagementMenu';
import { fetchNui } from '@/utils/fetchNui';
import ConfirmDialog from '@/components/ConfirmDialog';
import { t } from '@/locale';
import type { MgmtOrder } from '@/types';

const fmt = (n: number) => n.toLocaleString('en-US');

function relTime(ts: number) {
  const diff = ts - Math.floor(Date.now() / 1000);
  const abs  = Math.abs(diff);
  if (abs < 60)    return diff >= 0 ? t('time.now') : t('time.just_now');
  if (abs < 3600)  return diff < 0 ? t('time.m_ago', Math.round(abs / 60))   : t('time.m', Math.round(abs / 60));
  if (abs < 86400) return diff < 0 ? t('time.h_ago', Math.round(abs / 3600)) : t('time.h', Math.round(abs / 3600));
  return diff < 0 ? t('time.d_ago', Math.round(abs / 86400)) : t('time.d', Math.round(abs / 86400));
}

export default function Orders() {
  const { dealershipKey } = useMgmt();
  const [rows, setRows] = useState<MgmtOrder[]>([]);
  const [busy, setBusy] = useState<number | null>(null);

  const reload = async () => {
    const resp = await fetchNui<MgmtOrder[]>('mgmt:orders', { key: dealershipKey });
    setRows(resp || []);
  };

  useEffect(() => { if (dealershipKey) reload(); }, [dealershipKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const [pendingRepo, setPendingRepo] = useState<MgmtOrder | null>(null);

  const askRepo = (order: MgmtOrder) => setPendingRepo(order);
  const confirmRepo = async () => {
    if (!pendingRepo) return;
    setBusy(pendingRepo.id);
    const ok = await fetchNui<boolean>('mgmt:cancelLoan', { key: dealershipKey, id: pendingRepo.id });
    if (ok) await reload();
    setBusy(null);
    setPendingRepo(null);
  };

  return (
    <div className="flex flex-col gap-3 pt-2">
      <div className="ox-section-head">
        <span className="ox-section-icon"><FaFileInvoiceDollar size={12} /></span>
        {t('mgmt.orders.title')}
        <span className="ox-section-sub">{rows.length} {rows.length === 1 ? t('mgmt.orders.order_one') : t('mgmt.orders.order_many')}</span>
        <button type="button" onClick={reload}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] font-bold text-ox-bright border border-[#373a40] hover:border-white/40 ml-2">
          <FaArrowRotateRight size={10} /> {t('common.refresh')}
        </button>
      </div>

      {rows.length === 0 && (
        <span className="text-[14px] text-ox-subtle font-medium px-3 py-4">{t('mgmt.orders.empty')}</span>
      )}

      <div className="ox-table-head grid grid-cols-[2fr_1fr_1fr_1fr_auto_auto] gap-2">
        <span>{t('table.vehicle')}</span>
        <span>{t('table.customer')}</span>
        <span>{t('table.progress')}</span>
        <span>{t('table.remaining')}</span>
        <span>{t('table.next_due')}</span>
        <span className="text-right">{t('table.action')}</span>
      </div>

      <div className="flex flex-col gap-1.5">
        {rows.map((o) => {
          const overdue = o.next_due_at <= Math.floor(Date.now() / 1000);
          return (
            <div key={o.id}
                 className={`ox-card grid grid-cols-[2fr_1fr_1fr_1fr_auto_auto] gap-2 items-center px-3 py-2.5 text-[14px] ${overdue ? 'border-red-400/30' : ''}`}>
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-ox-bright truncate">{o.vehicle_name || o.vehicle_model}</span>
                <span className="text-[11px] font-mono text-ox-subtle truncate">{o.plate}</span>
              </div>
              <span className="text-ox-text font-mono text-[12px] truncate">{o.identifier}</span>
              <div className="flex flex-col gap-1">
                <span className="text-[12px] text-ox-text font-bold">{o.payments_made}/{o.term}</span>
                <div className="ox-stat-bar">
                  <div className="ox-stat-bar-fill" style={{ width: `${(o.payments_made / Math.max(1, o.term)) * 100}%` }} />
                </div>
              </div>
              <span className="font-mono font-bold text-ox-bright">${fmt(o.remaining)}</span>
              {overdue ? (
                <span className="ox-pill ox-pill-danger">{t('status.overdue')}</span>
              ) : (
                <span className="font-mono text-[12px] text-ox-subtle">{relTime(o.next_due_at)}</span>
              )}
              <button type="button"
                      disabled={busy === o.id}
                      onClick={() => askRepo(o)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] text-[12px] font-bold border border-red-400/40 text-red-200 bg-red-500/10 hover:bg-red-500/20 transition-colors">
                <FaCarBurst size={11} /> {busy === o.id ? '...' : t('mgmt.orders.repo')}
              </button>
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={pendingRepo !== null}
        destructive
        busy={busy === pendingRepo?.id}
        title={t('mgmt.orders.repo_title', pendingRepo?.vehicle_name || pendingRepo?.vehicle_model || t('common.vehicle_lc'))}
        message={t('mgmt.orders.repo_msg', pendingRepo?.plate ?? '')}
        confirmLabel={t('mgmt.orders.repossess')}
        onCancel={() => setPendingRepo(null)}
        onConfirm={confirmRepo}
      />
    </div>
  );
}
