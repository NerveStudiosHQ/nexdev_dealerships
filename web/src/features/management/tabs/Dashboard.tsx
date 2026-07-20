import { useEffect, useState } from 'react';
import {
  FaChartLine, FaReceipt, FaSackDollar, FaFileInvoiceDollar, FaCarBurst, FaClock,
} from 'react-icons/fa6';
import type { IconType } from 'react-icons';
import { useMgmt } from '../ManagementMenu';
import { fetchNui } from '@/utils/fetchNui';
import { t } from '@/locale';
import type { MgmtDashboardMetrics } from '@/types';

const fmt = (n: number) => n.toLocaleString('en-US');

function relTime(ts: number) {
  const diff = Math.floor(Date.now() / 1000) - ts;
  if (diff < 60)    return t('time.just_now');
  if (diff < 3600)  return t('time.m_ago', Math.round(diff / 60));
  if (diff < 86400) return t('time.h_ago', Math.round(diff / 3600));
  return t('time.d_ago', Math.round(diff / 86400));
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
      <div className="ox-section-head">
        <span className="ox-section-icon"><FaChartLine size={12} /></span>
        {t('mgmt.dashboard.title')}
        <span className="ox-section-sub">{t('mgmt.dashboard.sub')}</span>
      </div>

      {/* Top row: 4 KPI cards */}
      <div className="grid grid-cols-4 gap-3">
        <Kpi icon={FaReceipt}              label={t('mgmt.dashboard.total_sales')}   value={fmt(data.totalSales)}        hint={t('mgmt.dashboard.today', fmt(data.salesToday))} />
        <Kpi icon={FaSackDollar}           label={t('mgmt.dashboard.total_revenue')} value={`$${fmt(data.totalRevenue)}`} hint={t('mgmt.dashboard.today_money', fmt(data.revenueToday))} />
        <Kpi icon={FaFileInvoiceDollar}    label={t('mgmt.dashboard.active_loans')}  value={fmt(data.activeLoans)}       hint={t('mgmt.dashboard.owed', fmt(data.outstandingDebt))} />
        <Kpi icon={FaCarBurst}             label={t('mgmt.dashboard.repossessions')} value={fmt(data.repossessed)}       hint={t('mgmt.dashboard.all_time')} warn={data.repossessed > 0} />
      </div>

      <div className="ox-section-head">
        <span className="ox-section-icon"><FaClock size={12} /></span>
        {t('mgmt.dashboard.recent')}
        <span className="ox-section-sub">{data.recentSales.length} {data.recentSales.length === 1 ? t('mgmt.dashboard.record_one') : t('mgmt.dashboard.record_many')}</span>
      </div>

      {/* Recent sales */}
      <div className="flex flex-col gap-3">
        {data.recentSales.length === 0 && (
          <span className="text-[14px] text-ox-subtle font-medium px-3 py-4">{t('mgmt.dashboard.no_sales')}</span>
        )}
        <div className="flex flex-col gap-2">
          {data.recentSales.map((s) => (
            <div key={s.id}
                 className="ox-card p-3 grid grid-cols-[1fr_1fr_auto] gap-3 items-center text-[14px]">
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-ox-bright truncate">{s.vehicle_name || s.vehicle_model}</span>
                <span className="text-[12px] font-mono text-ox-subtle truncate">{s.plate}</span>
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-semibold text-ox-text truncate">{s.player_name || t('common.unknown')}</span>
                <span className={`ox-pill ${s.payment_kind === 'finance' ? 'ox-pill-info' : 'ox-pill-muted'} self-start mt-0.5`}>
                  {s.payment_kind === 'finance' ? t('status.financed') : t('status.paid_full')}
                </span>
              </div>
              <div className="flex flex-col items-end">
                <span className="font-mono font-bold text-ox-bright">${fmt(s.final_price)}</span>
                <span className="text-[12px] text-ox-subtle">{relTime(s.created_at)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, hint, warn }:
  { icon: IconType; label: string; value: string; hint?: string; warn?: boolean }) {
  return (
    <div className="ox-card p-4 flex flex-col gap-1.5 relative overflow-hidden">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-ox-subtle">{label}</span>
        <Icon size={14} className={warn ? 'text-red-300' : 'text-ox-subtle/70'} />
      </div>
      <span className={`text-[28px] font-mono font-bold leading-none ${warn ? 'text-red-300' : 'text-ox-bright'}`}>
        {value}
      </span>
      {hint && <span className="text-[12px] font-medium text-ox-subtle">{hint}</span>}
    </div>
  );
}

