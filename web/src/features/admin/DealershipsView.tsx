/**
 * DealershipsView — admin page that lists every dealership from
 * Config.Dealerships joined with its nexdev_dealership_settings row.
 * Lets the admin assign a player as owner, clear the owner, or erase
 * the DB row for dealerships removed from the config file.
 */
import { useEffect, useMemo, useState } from 'react';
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
    <div className="ox-panel ox-window h-full flex flex-col">
      {/* 1fr/auto/1fr grid rather than justify-between: the back button and
          the close button are different widths, so space-between would push
          the "centred" title off-centre by the difference. */}
      <header className="ox-head shrink-0 grid grid-cols-[1fr_auto_1fr] items-center gap-5 px-7 py-4">
        <button type="button" onClick={onBack} className="ox-btn-slim justify-self-start">
          <FaArrowLeft size={12} /> {t('common.back')}
        </button>
        <div className="ox-titles items-center text-center">
          <h1 className="ox-title">{t('admin.dealerships_title')}</h1>
          <span className="ox-subtitle">{t('admin.dealerships_subtitle')}</span>
        </div>
        <button type="button" onClick={closeAdmin} aria-label={t('common.close')}
                className="ox-icon-btn ox-icon-btn-danger justify-self-end">
          <FaXmark size={15} />
        </button>
      </header>

      <div className="ox-body ox-stack flex-1 min-h-0 gap-3.5 px-7 py-5 overflow-hidden">
        <div className="ox-well flex items-center gap-3 px-3 py-3">
          <div className="relative flex-1">
            <FaMagnifyingGlass size={12}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-ox-dim" />
            <input type="text" placeholder={t('common.search_ph')}
                   value={q} onChange={(e) => setQ(e.target.value)}
                   className="ox-input-slim !pl-9" />
          </div>
          <span className="ox-divider-v my-1" />
          <span className="text-[13px] font-mono font-bold text-ox-text tabular-nums whitespace-nowrap">
            {filtered.length}<span className="text-ox-dim"> / {data?.rows.length ?? 0}</span>
          </span>
        </div>

        <div className="ox-note">{t('admin.dealerships_notice')}</div>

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
          <thead className="sticky top-0 z-10">
            <tr>
              <th className="ox-th text-left">{t('table.id')}</th>
              <th className="ox-th text-left">{t('table.type')}</th>
              <th className="ox-th text-left">{t('table.name')}</th>
              <th className="ox-th text-left">{t('table.owner')}</th>
              <th className="ox-th text-left">{t('table.bank_balance')}</th>
              <th className="ox-th text-left">{t('table.status')}</th>
              <th className="ox-th" />
              <th className="ox-th" />
              <th className="ox-th" />
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 && (
              <tr><td colSpan={9} className="px-3 py-8">
                <div className="ox-empty">
                  <span className="ox-empty-icon"><FaMagnifyingGlass size={17} /></span>
                  <span className="ox-empty-title">{t('admin.no_dealerships_found')}</span>
                </div>
              </td></tr>
            )}
            {pageRows.map((r) => (
              <tr key={r.key} className="border-b border-[#2c2e33] hover:bg-[#212226] transition-colors text-[14px]">
                <td className="px-3 py-3 truncate font-mono font-bold text-ox-bright">{r.key}</td>
                <td className="px-3 py-3 truncate text-ox-muted">{r.type === 'owned' ? t('mgmt.settings.owned') : t('mgmt.settings.self_service')}</td>
                <td className="px-3 py-3 truncate font-bold text-ox-bright">
                  {r.name || <span className="text-ox-dim">—</span>}
                </td>
                <td className="px-3 py-3 truncate text-ox-text">
                  {r.ownerName || r.ownerIdentifier || <span className="text-ox-dim">—</span>}
                </td>
                <td className="px-3 py-3 truncate font-mono font-bold text-ox-bright tabular-nums">
                  {r.bankBalance > 0
                    ? `$${fmt(r.bankBalance)}`
                    : <span className="text-ox-dim">—</span>}
                </td>
                <td className="px-3 py-3 truncate">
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
                <td className="px-1 py-3 text-center">
                  {r.status === 'removed' ? (
                    <button type="button" onClick={() => setErasing(r)} className="ox-btn-mini-danger">
                      <FaTrash size={10} /> {t('admin.erase')}
                    </button>
                  ) : r.type === 'owned' ? (
                    <button type="button" onClick={() => setSetting(r)} className="ox-btn-mini">
                      <FaKey size={10} /> {t('admin.set_owner')}
                    </button>
                  ) : null}
                </td>
                <td className="px-1 py-3 text-center">
                  {r.status === 'active' && (
                    <button type="button" onClick={() => setStocking(r)} className="ox-btn-mini">
                      <FaBoxesStacked size={10} /> {t('admin.stock_btn')}
                    </button>
                  )}
                </td>
                <td className="px-1 py-3 text-center">
                  {r.status === 'active' && (
                    <button type="button"
                            onClick={() => fetchNui<boolean>('admin:openManagement', { key: r.key })}
                            className="ox-btn-mini-primary">
                      <FaWrench size={10} /> {t('admin.manage')}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          </table>
        </div>
      </div>

      <footer className="ox-foot shrink-0 flex items-center justify-between gap-3 px-7 py-3.5">
        <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}
                className="ox-btn-slim">
          ← {t('common.previous')}
        </button>
        <div className="flex items-center gap-3 text-[13px] text-ox-muted font-semibold">
          <span className="tabular-nums">{t('common.page_of', page, totalPages)}</span>
          <span className="ox-divider-v h-4" />
          <span className="flex items-center gap-1.5">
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
          <span className="ox-divider-v h-4" />
          <span className="tabular-nums">{filtered.length} {filtered.length === 1 ? t('common.dealer_one') : t('common.dealer_many')}</span>
        </div>
        <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)}
                className="ox-btn-slim">
          {t('common.next')} →
        </button>
      </footer>

      <>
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
      </>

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

