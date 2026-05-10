import { useEffect, useState } from 'react';
import { useMgmt } from '../ManagementMenu';
import { fetchNui } from '@/utils/fetchNui';
import type { MgmtDashboardMetrics } from '@/types';

const fmt = (n: number) => n.toLocaleString('en-US');

function relTime(ts: number) {
  const diff = Math.floor(Date.now() / 1000) - ts;
  if (diff < 60)    return 'just now';
  if (diff < 3600)  return `${Math.round(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.round(diff / 3600)}h ago`;
  return `${Math.round(diff / 86400)}d ago`;
}

export default function Dashboard() {
  const { dealershipKey } = useMgmt();
  const EMPTY: MgmtDashboardMetrics = {
    totalSales: 0, totalRevenue: 0, salesToday: 0, revenueToday: 0,
    activeLoans: 0, outstandingDebt: 0, repossessed: 0, recentSales: [],
  };
  const [data, setData] = useState<MgmtDashboardMetrics>(EMPTY);

  useEffect(() => {
    if (!dealershipKey) return;
    let cancelled = false;
    (async () => {
      const resp = await fetchNui<MgmtDashboardMetrics>('mgmt:dashboard', { key: dealershipKey });
      if (!cancelled && resp) setData(resp);
    })();
    return () => { cancelled = true; };
  }, [dealershipKey]);

  return (
    <div className="flex flex-col gap-5 pt-2">
      {/* Top row: 4 KPI cards */}
      <div className="grid grid-cols-4 gap-3">
        <Kpi label="Total Sales" value={fmt(data.totalSales)} hint={`${fmt(data.salesToday)} today`} />
        <Kpi label="Total Revenue" value={`$${fmt(data.totalRevenue)}`} hint={`$${fmt(data.revenueToday)} today`} />
        <Kpi label="Active Loans" value={fmt(data.activeLoans)} hint={`$${fmt(data.outstandingDebt)} owed`} />
        <Kpi label="Repossessions" value={fmt(data.repossessed)} hint="all-time" warn={data.repossessed > 0} />
      </div>

      {/* Recent sales */}
      <div className="flex flex-col gap-3">
        <span className="text-[14px] font-bold text-ox-bright">Recent sales</span>
        {data.recentSales.length === 0 && (
          <span className="text-[13px] text-ox-subtle font-medium">No sales recorded yet.</span>
        )}
        <div className="flex flex-col gap-2">
          {data.recentSales.map((s) => (
            <div key={s.id}
                 className="ox-card p-3 grid grid-cols-[1fr_1fr_auto] gap-3 items-center text-[13px]">
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-ox-bright truncate">{s.vehicle_name || s.vehicle_model}</span>
                <span className="text-[11px] font-mono text-ox-subtle truncate">{s.plate}</span>
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-semibold text-ox-text truncate">{s.player_name || 'unknown'}</span>
                <span className="text-[11px] text-ox-subtle">{s.payment_kind === 'finance' ? 'Financed' : 'Paid in Full'}</span>
              </div>
              <div className="flex flex-col items-end">
                <span className="font-mono font-bold text-ox-bright">${fmt(s.final_price)}</span>
                <span className="text-[11px] text-ox-subtle">{relTime(s.created_at)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Kpi({ label, value, hint, warn }:
  { label: string; value: string; hint?: string; warn?: boolean }) {
  return (
    <div className="ox-card p-4 flex flex-col gap-1">
      <span className="text-[12px] font-bold text-ox-subtle">{label}</span>
      <span className={`text-[26px] font-mono font-bold leading-none ${warn ? 'text-red-300' : 'text-ox-bright'}`}>
        {value}
      </span>
      {hint && <span className="text-[11px] font-medium text-ox-subtle mt-1">{hint}</span>}
    </div>
  );
}

