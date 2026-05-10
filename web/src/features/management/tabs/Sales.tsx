import { useEffect, useState } from 'react';
import { useMgmt } from '../ManagementMenu';
import { fetchNui } from '@/utils/fetchNui';
import type { MgmtSalesPage } from '@/types';

const fmt = (n: number) => n.toLocaleString('en-US');

function dateStr(ts: number) {
  return new Date(ts * 1000).toLocaleString();
}

export default function Sales() {
  const { dealershipKey } = useMgmt();
  const [data, setData] = useState<MgmtSalesPage | null>(null);
  const [page, setPage] = useState(1);

  useEffect(() => { setPage(1); }, [dealershipKey]);

  useEffect(() => {
    if (!dealershipKey) return;
    let cancelled = false;
    (async () => {
      const resp = await fetchNui<MgmtSalesPage>('mgmt:sales', { key: dealershipKey, page });
      if (!cancelled) setData(resp || null);
    })();
    return () => { cancelled = true; };
  }, [dealershipKey, page]);

  const rows = data?.rows || [];
  const totalPages = data ? Math.max(1, Math.ceil((data.total || 0) / (data.pageSize || 25))) : 1;

  return (
    <div className="flex flex-col gap-3 pt-2">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-bold text-ox-subtle">
          {fmt(data?.total || 0)} total sales · page {page}/{totalPages}
        </span>
        <div className="flex items-center gap-2">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}
                  className="ox-btn !px-3 !py-1.5 !text-[12px]">← Prev</button>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)}
                  className="ox-btn !px-3 !py-1.5 !text-[12px]">Next →</button>
        </div>
      </div>

      {rows.length === 0 && (
        <span className="text-[13px] text-ox-subtle font-medium">No sales recorded.</span>
      )}

      <div className="grid grid-cols-[2fr_1fr_1fr_1fr_auto] gap-2 text-[11px] font-bold text-ox-subtle px-2">
        <span>Vehicle</span>
        <span>Customer</span>
        <span>Type</span>
        <span>When</span>
        <span className="text-right">Price</span>
      </div>

      <div className="flex flex-col gap-1.5">
        {rows.map((s) => (
          <div key={s.id} className="ox-card grid grid-cols-[2fr_1fr_1fr_1fr_auto] gap-2 items-center px-3 py-2 text-[13px]">
            <div className="flex flex-col min-w-0">
              <span className="font-bold text-ox-bright truncate">{s.vehicle_name || s.vehicle_model}</span>
              <span className="text-[10px] font-mono text-ox-subtle truncate">{s.plate}</span>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-ox-text font-semibold truncate">{s.player_name || 'unknown'}</span>
              <span className="text-[10px] font-mono text-ox-subtle truncate">{s.identifier}</span>
            </div>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border w-fit ${
              s.payment_kind === 'finance'
                ? 'bg-blue-500/10 border-blue-400/40 text-blue-200'
                : 'bg-emerald-500/10 border-emerald-400/40 text-emerald-200'
            }`}>
              {s.payment_kind === 'finance' ? 'Financed' : 'Full'}
            </span>
            <span className="text-[11px] font-mono text-ox-subtle">{dateStr(s.created_at)}</span>
            <span className="font-mono font-bold text-ox-bright text-right">${fmt(s.final_price)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
