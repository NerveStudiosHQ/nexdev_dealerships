import { useEffect, useState } from 'react';
import { FaReceipt, FaChevronLeft, FaChevronRight } from 'react-icons/fa6';
import { useMgmt } from '../ManagementMenu';
import { fetchNui } from '@/utils/fetchNui';
import { t } from '@/locale';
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
      <div className="ox-section-head">
        <span className="ox-section-icon"><FaReceipt size={12} /></span>
        {t('mgmt.sales.title')}
        <span className="ox-section-sub">
          {t('mgmt.sales.meta', fmt(data?.total || 0), page, totalPages)}
        </span>
      </div>

      <div className="flex items-center justify-end gap-2">
        <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}
                className="ox-btn !px-3 !py-1.5 !text-[12px]">
          <FaChevronLeft size={10} /> {t('common.prev')}
        </button>
        <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)}
                className="ox-btn !px-3 !py-1.5 !text-[12px]">
          {t('common.next')} <FaChevronRight size={10} />
        </button>
      </div>

      {rows.length === 0 && (
        <span className="text-[13px] text-ox-subtle font-medium px-3 py-4">{t('mgmt.sales.empty')}</span>
      )}

      <div className="ox-table-head grid grid-cols-[2fr_1fr_1fr_1fr_auto] gap-2">
        <span>{t('table.vehicle')}</span>
        <span>{t('table.customer')}</span>
        <span>{t('table.type')}</span>
        <span>{t('table.when')}</span>
        <span className="text-right">{t('table.price')}</span>
      </div>

      <div className="flex flex-col gap-1.5">
        {rows.map((s) => (
          <div key={s.id} className="ox-card grid grid-cols-[2fr_1fr_1fr_1fr_auto] gap-2 items-center px-3 py-2 text-[13px]">
            <div className="flex flex-col min-w-0">
              <span className="font-bold text-ox-bright truncate">{s.vehicle_name || s.vehicle_model}</span>
              <span className="text-[10px] font-mono text-ox-subtle truncate">{s.plate}</span>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-ox-text font-semibold truncate">{s.player_name || t('common.unknown')}</span>
              <span className="text-[10px] font-mono text-ox-subtle truncate">{s.identifier}</span>
            </div>
            <span className={`ox-pill ${s.payment_kind === 'finance' ? 'ox-pill-info' : 'ox-pill-success'} w-fit`}>
              {s.payment_kind === 'finance' ? t('status.financed') : t('status.full')}
            </span>
            <span className="text-[11px] font-mono text-ox-subtle">{dateStr(s.created_at)}</span>
            <span className="font-mono font-bold text-ox-bright text-right">${fmt(s.final_price)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
