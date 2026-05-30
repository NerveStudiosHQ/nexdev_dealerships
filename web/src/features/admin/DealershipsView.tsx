/**
 * DealershipsView — admin page that lists every dealership from
 * Config.Dealerships joined with its nex_dealership_settings row.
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
import SetOwnerModal from './SetOwnerModal';
import StockManagerModal from './StockManagerModal';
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
          <FaArrowLeft size={12} /> Back
        </button>
        <h1 className="text-[20px] font-bold text-ox-bright">Dealerships Admin</h1>
        <button type="button" onClick={closeAdmin} aria-label="Close"
                className="text-ox-subtle hover:text-ox-bright transition-colors leading-none">
          <FaXmark size={20} />
        </button>
      </header>

      <div className="relative">
        <FaMagnifyingGlass size={12}
          className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-ox-subtle" />
        <input type="text" placeholder="Search"
               value={q} onChange={(e) => setQ(e.target.value)}
               className="w-full bg-black border border-white/15 rounded-md pl-9 pr-3 py-2 text-[13px] font-semibold text-ox-bright placeholder:text-ox-subtle outline-none focus:border-white/40" />
      </div>

      <div className="text-[12px] font-medium text-ox-subtle bg-white/5 border border-white/10 rounded-md px-3 py-2 leading-snug">
        New dealerships are created in the config file. They will appear here after a script restart.
        Dealerships removed from the config will show as <span className="font-bold">Removed</span>,
        and you can erase all their database data from here.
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
            <tr className="border-b border-dashed border-white/10 text-[10px] font-bold uppercase tracking-[0.08em] text-ox-subtle/80">
              <th className="text-left px-3 py-2">ID</th>
              <th className="text-left px-3 py-2">Type</th>
              <th className="text-left px-3 py-2">Name</th>
              <th className="text-left px-3 py-2">Owner</th>
              <th className="text-left px-3 py-2">Bank balance</th>
              <th className="text-left px-3 py-2">Status</th>
              <th />
              <th />
              <th />
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 && (
              <tr><td colSpan={9} className="text-[13px] text-ox-subtle font-medium px-3 py-6 text-center">
                No dealerships found.
              </td></tr>
            )}
            {pageRows.map((r) => (
              <tr key={r.key} className="border-b border-white/5 hover:bg-white/[0.03] text-[13px]">
                <td className="px-3 py-2.5 truncate font-mono font-bold text-ox-bright">{r.key}</td>
                <td className="px-3 py-2.5 truncate text-ox-subtle">{r.type}</td>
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
                      <FaCheck size={9} /> Active
                    </span>
                  ) : (
                    <span className="ox-pill ox-pill-warn">
                      <FaXmark size={9} /> Removed
                    </span>
                  )}
                </td>
                <td className="px-1 py-2.5 text-center">
                  {r.status === 'removed' ? (
                    <button type="button" onClick={() => setErasing(r)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold bg-red-500/15 border border-red-400/40 text-red-200 hover:bg-red-500/25 transition-colors whitespace-nowrap">
                      <FaTrash size={10} /> Erase
                    </button>
                  ) : r.type === 'owned' ? (
                    <button type="button" onClick={() => setSetting(r)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold bg-white/10 text-ox-bright border border-white/15 hover:border-white/40 transition-colors whitespace-nowrap">
                      <FaKey size={10} /> Set Owner
                    </button>
                  ) : null}
                </td>
                <td className="px-1 py-2.5 text-center">
                  {r.status === 'active' && (
                    <button type="button" onClick={() => setStocking(r)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold bg-white/10 text-ox-bright border border-white/15 hover:border-white/40 transition-colors whitespace-nowrap">
                      <FaBoxesStacked size={10} /> Stock
                    </button>
                  )}
                </td>
                <td className="px-1 py-2.5 text-center">
                  {r.status === 'active' && (
                    <button type="button"
                            onClick={() => fetchNui<boolean>('admin:openManagement', { key: r.key })}
                            className="ox-btn-blue !px-2.5 !py-1 !text-[11px]">
                      <FaWrench size={10} /> Manage
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <footer className="flex items-center justify-between gap-3 pt-1 border-t border-white/10 mt-1">
        <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}
                className="px-3 py-1.5 rounded-md text-[12px] font-bold border border-white/15 text-ox-text disabled:opacity-30 hover:border-white/40 transition-colors">
          ← Previous
        </button>
        <div className="flex items-center gap-3 text-[12px] text-ox-subtle font-semibold">
          <span>Page <span className="text-ox-bright font-bold">{page}</span> of <span className="text-ox-bright font-bold">{totalPages}</span></span>
          <span className="flex items-center gap-1">
            Show
            <select value={pageSize}
                    onChange={(e) => setPageSize(parseInt(e.target.value, 10))}
                    className="bg-black border border-white/15 rounded-md px-1.5 py-0.5 text-[12px] font-semibold text-ox-bright outline-none">
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </span>
          <span>{filtered.length} dealer{filtered.length === 1 ? '' : 's'}</span>
        </div>
        <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)}
                className="px-3 py-1.5 rounded-md text-[12px] font-bold border border-white/15 text-ox-text disabled:opacity-30 hover:border-white/40 transition-colors">
          Next →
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
        title={`Erase ${erasing?.key} data?`}
        message={`This wipes all per-dealership database state (settings, hidden models, display vehicles, owner, bank balance) for "${erasing?.key}". The config file is untouched. This cannot be undone.`}
        confirmLabel="Erase"
        onCancel={() => setErasing(null)}
        onConfirm={onErase}
      />
    </div>
  );
}

