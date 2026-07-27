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

  const COLS = 'grid-cols-[2fr_1.4fr_120px_1.2fr_130px]';

  return (
    <div className="flex flex-col gap-4">
      <div className="ox-section-head">
        <span className="ox-section-icon"><FaReceipt size={13} /></span>
        {t('mgmt.sales.title')}
        <span className="ox-section-sub">
          {t('mgmt.sales.meta', fmt(data?.total || 0), page, totalPages)}
        </span>
        <span className="flex items-center gap-1.5 ml-2">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}
                  className="ox-btn-mini">
            <FaChevronLeft size={10} /> {t('common.prev')}
          </button>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)}
                  className="ox-btn-mini">
            {t('common.next')} <FaChevronRight size={10} />
          </button>
        </span>
      </div>

      <div className={`ox-table-head grid ${COLS} gap-3`}>
        <span>{t('table.vehicle')}</span>
        <span>{t('table.customer')}</span>
        <span>{t('table.type')}</span>
        <span>{t('table.when')}</span>
        <span className="text-right">{t('table.price')}</span>
      </div>

      {rows.length === 0 ? (
        <div className="ox-empty">
          <span className="ox-empty-icon"><FaReceipt size={18} /></span>
          <span className="ox-empty-title">{t('mgmt.sales.empty')}</span>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {rows.map((s) => (
            <div key={s.id} className={`ox-row grid ${COLS}`}>
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-ox-bright truncate">{s.vehicle_name || s.vehicle_model}</span>
                <span className="text-[11.5px] font-mono text-ox-dim truncate">{s.plate}</span>
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-ox-text font-semibold truncate">{s.player_name || t('common.unknown')}</span>
                <span className="text-[11.5px] font-mono text-ox-dim truncate">{s.identifier}</span>
              </div>
              <span className={`ox-pill w-fit ${s.payment_kind === 'finance' ? 'ox-pill-info' : 'ox-pill-success'}`}>
                {s.payment_kind === 'finance' ? t('status.financed') : t('status.full')}
              </span>
              <span className="text-[12px] font-mono text-ox-dim truncate">{dateStr(s.created_at)}</span>
              <span className="font-mono font-bold text-ox-bright text-right tabular-nums">${fmt(s.final_price)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
