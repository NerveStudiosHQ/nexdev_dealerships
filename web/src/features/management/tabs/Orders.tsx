import { useEffect, useState } from 'react';
import { useMgmt } from '../ManagementMenu';
import { fetchNui } from '@/utils/fetchNui';
import ConfirmDialog from '@/components/ConfirmDialog';
import type { MgmtOrder } from '@/types';

const fmt = (n: number) => n.toLocaleString('en-US');

function relTime(ts: number) {
  const diff = ts - Math.floor(Date.now() / 1000);
  const abs  = Math.abs(diff);
  if (abs < 60)    return diff >= 0 ? 'now' : 'just now';
  if (abs < 3600)  return `${Math.round(abs / 60)}m${diff < 0 ? ' ago' : ''}`;
  if (abs < 86400) return `${Math.round(abs / 3600)}h${diff < 0 ? ' ago' : ''}`;
  return `${Math.round(abs / 86400)}d${diff < 0 ? ' ago' : ''}`;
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
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-bold text-ox-subtle">{rows.length} active financed loans</span>
        <button type="button" onClick={reload} className="ox-btn !px-3 !py-1.5 !text-[12px]">Refresh</button>
      </div>

      {rows.length === 0 && (
        <span className="text-[13px] text-ox-subtle font-medium">No active orders.</span>
      )}

      <div className="grid grid-cols-[2fr_1fr_1fr_1fr_auto_auto] gap-2 text-[11px] font-bold text-ox-subtle px-2">
        <span>Vehicle</span>
        <span>Customer</span>
        <span>Progress</span>
        <span>Remaining</span>
        <span>Next due</span>
        <span></span>
      </div>

      <div className="flex flex-col gap-1.5">
        {rows.map((o) => {
          const overdue = o.next_due_at <= Math.floor(Date.now() / 1000);
          return (
            <div key={o.id}
                 className={`ox-card grid grid-cols-[2fr_1fr_1fr_1fr_auto_auto] gap-2 items-center px-3 py-2.5 text-[13px] ${overdue ? 'border-red-400/30' : ''}`}>
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-ox-bright truncate">{o.vehicle_name || o.vehicle_model}</span>
                <span className="text-[10px] font-mono text-ox-subtle truncate">{o.plate}</span>
              </div>
              <span className="text-ox-text font-mono text-[11px] truncate">{o.identifier}</span>
              <div className="flex flex-col gap-1">
                <span className="text-[11px] text-ox-text font-bold">{o.payments_made}/{o.term}</span>
                <div className="ox-stat-bar">
                  <div className="ox-stat-bar-fill" style={{ width: `${(o.payments_made / Math.max(1, o.term)) * 100}%` }} />
                </div>
              </div>
              <span className="font-mono font-bold text-ox-bright">${fmt(o.remaining)}</span>
              <span className={`font-mono text-[11px] ${overdue ? 'text-red-300 font-bold' : 'text-ox-subtle'}`}>
                {overdue ? 'Overdue' : relTime(o.next_due_at)}
              </span>
              <button type="button"
                      disabled={busy === o.id}
                      onClick={() => askRepo(o)}
                      className="px-2.5 py-1 rounded-[8px] text-[11px] font-bold border border-red-400/40 text-red-200 bg-red-500/10 hover:bg-red-500/20 transition-colors">
                {busy === o.id ? '...' : 'Repo'}
              </button>
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={pendingRepo !== null}
        destructive
        busy={busy === pendingRepo?.id}
        title={`Repossess ${pendingRepo?.vehicle_name || pendingRepo?.vehicle_model || 'vehicle'}?`}
        message={`This deletes the loan and removes the vehicle (${pendingRepo?.plate ?? ''}) from the customer's garage. This cannot be undone.`}
        confirmLabel="Repossess"
        onCancel={() => setPendingRepo(null)}
        onConfirm={confirmRepo}
      />
    </div>
  );
}
