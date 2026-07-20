/**
 * DealershipsView — admin page that lists every dealership from
 * Config.Dealerships joined with its nexdev_dealership_settings row.
 * Lets the admin assign a player as owner, clear the owner, or erase
 * the DB row for dealerships removed from the config file.
 */
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  FaArrowLeft, FaBoxesStacked, FaCheck, FaKey, FaMagnifyingGlass, FaTrash, FaWrench, FaXmark,
} from 'react-icons/fa6';
import { useMenu } from '@/store/MenuContext';
import { fetchNui } from '@/utils/fetchNui';
import ConfirmDialog from '@/components/ConfirmDialog';
import Select from '@/components/Select';
import SetOwnerModal from './SetOwnerModal';
import StockManagerModal from './StockManagerModal';
import { t } from '@/locale';
import type { AdminDealershipRow, AdminDealershipsResponse } from '@/types';

const fmt = (n: number) => n.toLocaleString('en-US');

interface Props {
  onBack: () => void;
}

export default function DealershipsView({ onBack }: Props) {
  const { closeAdmin } = useMenu();
  const [data, setData]         = useState<AdminDealershipsResponse | null>(null);
  const [q, setQ]               = useState('');
  const [page, setPage]         = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [setting, setSetting]   = useState<AdminDealershipRow | null>(null);
  const [stocking, setStocking] = useState<AdminDealershipRow | null>(null);
  const [erasing, setErasing]   = useState<AdminDealershipRow | null>(null);
  const [busy, setBusy]         = useState(false);

  const reload = async () => {
    const resp = await fetchNui<AdminDealershipsResponse>('admin:listDealerships');
    if (resp) setData(resp);
  };

  useEffect(() => { reload(); }, []);
  useEffect(() => { setPage(1); }, [q, pageSize]);

  const filtered = useMemo(() => {
    const rows = data?.rows || [];
    const term = q.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((r) =>
      r.key.toLowerCase().includes(term)
      || (r.name || '').toLowerCase().includes(term)
      || (r.ownerName || '').toLowerCase().includes(term)
      || r.type.toLowerCase().includes(term),
    );
  }, [data, q]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const onErase = async () => {
    if (!erasing) return;
    setBusy(true);
    const ok = await fetchNui<boolean>('admin:eraseDealership', { key: erasing.key });
    setBusy(false);
    if (ok) await reload();
    setErasing(null);
  };

  return (
    <div className="ox-panel h-full flex flex-col px-6 py-5 gap-4 overflow-hidden">
      <header className="flex items-center justify-between gap-4">
        <button type="button" onClick={onBack}
                className="flex items-center gap-1.5 text-[13px] font-bold text-ox-subtle hover:text-ox-bright transition-colors">
          <FaArrowLeft size={12} /> {t('common.back')}
        </button>
        <h1 className="text-[20px] font-bold text-ox-bright">{t('admin.dealerships_title')}</h1>
        <button type="button" onClick={closeAdmin} aria-label={t('common.close')}
                className="text-ox-subtle hover:text-ox-bright transition-colors leading-none">
          <FaXmark size={20} />
        </button>
      </header>

      <div className="relative">
        <FaMagnifyingGlass size={12}
          className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-ox-subtle" />
        <input type="text" placeholder={t('common.search_ph')}
               value={q} onChange={(e) => setQ(e.target.value)}
               className="w-full bg-[#25262b] border border-[#373a40] rounded-md pl-9 pr-3 py-2 text-[13px] font-semibold text-ox-bright placeholder:text-ox-subtle outline-none focus:border-white/40" />
      </div>

      <div className="text-[12px] font-medium text-ox-subtle bg-[#25262b] border border-[#2c2e33] rounded-md px-3 py-2 leading-snug">
        {t('admin.dealerships_notice')}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto pr-1 -mr-1">
        <table className="w-full table-fixed border-collapse">
          <colgroup>
            <col style={{ width: '10%' }} />   {/* ID */}
            <col style={{ width: '11%' }} />   {/* Type */}
            <col style={{ width: '20%' }} />   {/* Name */}
            <col style={{ width: '15%' }} />   {/* Owner */}
            <col style={{ width: '11%' }} />   {/* Bank Balance */}
            <col style={{ width: '9%' }}  />   {/* Status */}
            <col style={{ width: '120px' }} /> {/* Set Owner */}
            <col style={{ width: '100px' }} /> {/* Stock */}
            <col style={{ width: '110px' }} /> {/* Manage / Erase */}
          </colgroup>
          <thead>
            <tr className="border-b border-dashed border-[#2c2e33] text-[10px] font-bold uppercase tracking-[0.08em] text-ox-subtle/80">
              <th className="text-left px-3 py-2">{t('table.id')}</th>
              <th className="text-left px-3 py-2">{t('table.type')}</th>
              <th className="text-left px-3 py-2">{t('table.name')}</th>
              <th className="text-left px-3 py-2">{t('table.owner')}</th>
              <th className="text-left px-3 py-2">{t('table.bank_balance')}</th>
              <th className="text-left px-3 py-2">{t('table.status')}</th>
              <th />
              <th />
              <th />
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 && (
              <tr><td colSpan={9} className="text-[13px] text-ox-subtle font-medium px-3 py-6 text-center">
                {t('admin.no_dealerships_found')}
              </td></tr>
            )}
            {pageRows.map((r) => (
              <tr key={r.key} className="border-b border-[#2c2e33] hover:bg-[#25262b] text-[13px]">
                <td className="px-3 py-2.5 truncate font-mono font-bold text-ox-bright">{r.key}</td>
                <td className="px-3 py-2.5 truncate text-ox-subtle">{r.type === 'owned' ? t('mgmt.settings.owned') : t('mgmt.settings.self_service')}</td>
                <td className="px-3 py-2.5 truncate font-bold text-ox-bright">
                  {r.name || <span className="text-ox-subtle/40">—</span>}
                </td>
                <td className="px-3 py-2.5 truncate text-ox-text">
                  {r.ownerName || r.ownerIdentifier || <span className="text-ox-subtle/40">—</span>}
                </td>
                <td className="px-3 py-2.5 truncate font-mono font-bold text-ox-bright">
                  {r.bankBalance > 0
                    ? `$${fmt(r.bankBalance)}`
                    : <span className="text-ox-subtle/40">—</span>}
                </td>
                <td className="px-3 py-2.5 truncate">
                  {r.status === 'active' ? (
                    <span className="ox-pill ox-pill-success">
                      <FaCheck size={9} /> {t('status.active')}
                    </span>
                  ) : (
                    <span className="ox-pill ox-pill-warn">
                      <FaXmark size={9} /> {t('status.removed')}
                    </span>
                  )}
                </td>
                <td className="px-1 py-2.5 text-center">
                  {r.status === 'removed' ? (
                    <button type="button" onClick={() => setErasing(r)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold bg-red-500/15 border border-red-400/40 text-red-200 hover:bg-red-500/25 transition-colors whitespace-nowrap">
                      <FaTrash size={10} /> {t('admin.erase')}
                    </button>
                  ) : r.type === 'owned' ? (
                    <button type="button" onClick={() => setSetting(r)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold bg-[#2c2e33] text-ox-bright border border-[#373a40] hover:border-white/40 transition-colors whitespace-nowrap">
                      <FaKey size={10} /> {t('admin.set_owner')}
                    </button>
                  ) : null}
                </td>
                <td className="px-1 py-2.5 text-center">
                  {r.status === 'active' && (
                    <button type="button" onClick={() => setStocking(r)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold bg-[#2c2e33] text-ox-bright border border-[#373a40] hover:border-white/40 transition-colors whitespace-nowrap">
                      <FaBoxesStacked size={10} /> {t('admin.stock_btn')}
                    </button>
                  )}
                </td>
                <td className="px-1 py-2.5 text-center">
                  {r.status === 'active' && (
                    <button type="button"
                            onClick={() => fetchNui<boolean>('admin:openManagement', { key: r.key })}
                            className="ox-btn-blue !px-2.5 !py-1 !text-[11px]">
                      <FaWrench size={10} /> {t('admin.manage')}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <footer className="flex items-center justify-between gap-3 pt-1 border-t border-[#2c2e33] mt-1">
        <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}
                className="px-3 py-1.5 rounded-md text-[12px] font-bold border border-[#373a40] text-ox-text disabled:opacity-30 hover:border-white/40 transition-colors">
          ← {t('common.previous')}
        </button>
        <div className="flex items-center gap-3 text-[12px] text-ox-subtle font-semibold">
          <span>{t('common.page_of', page, totalPages)}</span>
          <span className="flex items-center gap-1">
            {t('common.show')}
            <Select<number>
              size="xs" value={pageSize} onChange={setPageSize}
              aria-label={t('common.rows_per_page')}
              options={[
                { value: 10, label: '10' },
                { value: 25, label: '25' },
                { value: 50, label: '50' },
              ]}
            />
          </span>
          <span>{filtered.length} {filtered.length === 1 ? t('common.dealer_one') : t('common.dealer_many')}</span>
        </div>
        <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)}
                className="px-3 py-1.5 rounded-md text-[12px] font-bold border border-[#373a40] text-ox-text disabled:opacity-30 hover:border-white/40 transition-colors">
          {t('common.next')} →
        </button>
      </footer>

      <AnimatePresence>
        {setting && data && (
          <SetOwnerModal
            key="set-owner"
            dealership={setting}
            online={data.online || []}
            onClose={() => setSetting(null)}
            onSaved={async () => { await reload(); setSetting(null); }}
          />
        )}

        {stocking && (
          <StockManagerModal
            key="stock-manager"
            dealership={stocking}
            onClose={() => setStocking(null)}
          />
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={erasing !== null}
        destructive
        busy={busy}
        title={t('admin.erase_title', erasing?.key ?? '')}
        message={t('admin.erase_msg', erasing?.key ?? '')}
        confirmLabel={t('admin.erase')}
        onCancel={() => setErasing(null)}
        onConfirm={onErase}
      />
    </div>
  );
}

