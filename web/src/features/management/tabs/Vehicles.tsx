import { useEffect, useMemo, useState } from 'react';
import { FaCar, FaEye, FaEyeSlash, FaMagnifyingGlass } from 'react-icons/fa6';
import { useMgmt } from '../ManagementMenu';
import { fetchNui } from '@/utils/fetchNui';
import { t } from '@/locale';
import type { MgmtVehicleRow } from '@/types';

const fmt = (n: number) => n.toLocaleString('en-US');

export default function Vehicles() {
  const { dealershipKey } = useMgmt();
  const [rows, setRows]     = useState<MgmtVehicleRow[]>([]);
  const [search, setSearch] = useState('');
  const [showHidden, setShowHidden] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const reload = async () => {
    const resp = await fetchNui<MgmtVehicleRow[]>('mgmt:vehicles', { key: dealershipKey });
    setRows(resp || []);
  };

  useEffect(() => { if (dealershipKey) reload(); }, [dealershipKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows
      .filter((r) => showHidden || !r.hidden)
      .filter((r) => !term
        || (r.name || '').toLowerCase().includes(term)
        || r.model.toLowerCase().includes(term)
        || (r.brand || '').toLowerCase().includes(term));
  }, [rows, search, showHidden]);

  const onToggle = async (row: MgmtVehicleRow) => {
    setBusy(row.model);
    const ok = await fetchNui<boolean>('mgmt:setVehicleHidden', {
      key: dealershipKey, model: row.model, hidden: !row.hidden,
    });
    if (ok) setRows((rs) => rs.map((r) => r.model === row.model ? { ...r, hidden: !r.hidden } : r));
    setBusy(null);
  };

  const COLS = 'grid-cols-[2.2fr_1fr_1fr_140px_140px]';

  return (
    <div className="flex flex-col gap-4">
      <div className="ox-section-head">
        <span className="ox-section-icon"><FaCar size={13} /></span>
        {t('mgmt.vehicles.title')}
        <span className="ox-section-sub">{t('mgmt.vehicles.sub')}</span>
      </div>

      {/* Toolbar */}
      <div className="ox-well flex items-center gap-3 flex-wrap px-3 py-3">
        <div className="relative flex-1 min-w-[260px]">
          <FaMagnifyingGlass size={12}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-ox-dim" />
          <input
            type="text"
            placeholder={t('mgmt.vehicles.search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ox-input-slim !pl-9"
          />
        </div>
        <label className="flex items-center gap-2 text-[13px] font-bold text-ox-muted cursor-pointer whitespace-nowrap">
          <input type="checkbox" checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} />
          {t('mgmt.vehicles.show_hidden')}
        </label>
        <span className="ox-divider-v my-1" />
        <span className="text-[13px] font-mono font-bold text-ox-text tabular-nums whitespace-nowrap">
          {filtered.length}<span className="text-ox-dim"> / {rows.length}</span>
        </span>
      </div>

      <div className={`ox-table-head grid ${COLS} gap-3`}>
        <span>{t('table.vehicle')}</span>
        <span>{t('table.brand')}</span>
        <span>{t('table.category')}</span>
        <span className="text-right">{t('table.price')}</span>
        <span className="text-right">{t('table.visible')}</span>
      </div>

      {filtered.length === 0 ? (
        <div className="ox-empty">
          <span className="ox-empty-icon"><FaCar size={18} /></span>
          <span className="ox-empty-title">{t('common.no_matches')}</span>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {filtered.map((r) => (
            <div key={r.model}
                 className={`ox-row grid ${COLS} ${r.hidden ? 'opacity-60' : ''}`}>
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-ox-bright truncate">{r.name || r.model}</span>
                <span className="text-[11.5px] font-mono text-ox-dim truncate">{r.model}</span>
              </div>
              <span className="text-ox-text font-semibold truncate">{r.brand || '—'}</span>
              <span className="text-ox-muted font-medium truncate capitalize">{r.category}</span>
              <span className="font-mono font-bold text-ox-bright text-right tabular-nums">${fmt(r.price)}</span>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={busy === r.model}
                  onClick={() => onToggle(r)}
                  className={`ox-toggle ox-toggle-sm ${r.hidden ? '' : 'is-active'}`}
                >
                  {busy === r.model ? '…' : (
                    <>
                      {r.hidden ? <FaEyeSlash size={11} /> : <FaEye size={11} />}
                      {r.hidden ? t('mgmt.vehicles.hidden') : t('mgmt.vehicles.visible')}
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
