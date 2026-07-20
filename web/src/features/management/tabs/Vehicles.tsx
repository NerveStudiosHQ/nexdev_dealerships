import { useEffect, useMemo, useState } from 'react';
import { FaCar, FaEye, FaEyeSlash } from 'react-icons/fa6';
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

  return (
    <div className="flex flex-col gap-4 pt-2">
      <div className="ox-section-head">
        <span className="ox-section-icon"><FaCar size={12} /></span>
        {t('mgmt.vehicles.title')}
        <span className="ox-section-sub">{t('mgmt.vehicles.sub')}</span>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <input
          type="text"
          placeholder={t('mgmt.vehicles.search')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 min-w-[240px] bg-[#25262b] border border-[#373a40] rounded-md px-3 py-2 text-[14px] font-semibold text-ox-bright placeholder:text-ox-subtle outline-none focus:border-white/40"
        />
        <label className="flex items-center gap-2 text-[12px] font-bold text-ox-subtle cursor-pointer">
          <input type="checkbox" checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} />
          {t('mgmt.vehicles.show_hidden')}
        </label>
        <span className="text-[12px] font-mono font-semibold text-ox-text">
          {filtered.length} / {rows.length}
        </span>
      </div>

      <div className="ox-table-head grid grid-cols-[2fr_1fr_1fr_auto_auto] gap-2">
        <span>{t('table.vehicle')}</span>
        <span>{t('table.brand')}</span>
        <span>{t('table.category')}</span>
        <span className="text-right">{t('table.price')}</span>
        <span className="text-right">{t('table.visible')}</span>
      </div>

      <div className="flex flex-col gap-1.5">
        {filtered.map((r) => (
          <div key={r.model}
               className={`ox-card grid grid-cols-[2fr_1fr_1fr_auto_auto] gap-2 items-center px-3 py-2.5 text-[13px] ${r.hidden ? 'opacity-60' : ''}`}>
            <div className="flex flex-col min-w-0">
              <span className="font-bold text-ox-bright truncate">{r.name || r.model}</span>
              <span className="text-[10px] font-mono text-ox-subtle truncate">{r.model}</span>
            </div>
            <span className="text-ox-text font-semibold truncate">{r.brand || '-'}</span>
            <span className="text-ox-subtle font-medium truncate">{r.category}</span>
            <span className="font-mono font-bold text-ox-bright text-right">${fmt(r.price)}</span>
            <button
              type="button"
              disabled={busy === r.model}
              onClick={() => onToggle(r)}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[8px] text-[11px] font-bold border transition-colors ${
                r.hidden
                  ? 'bg-transparent text-ox-subtle border-[#373a40] hover:border-white/40'
                  : 'bg-ox-bright text-ox-bg border-white'
              }`}
            >
              {busy === r.model ? '...' : (
                <>
                  {r.hidden ? <FaEyeSlash size={10} /> : <FaEye size={10} />}
                  {r.hidden ? t('mgmt.vehicles.hidden') : t('mgmt.vehicles.visible')}
                </>
              )}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
