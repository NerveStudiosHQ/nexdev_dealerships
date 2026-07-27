import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { FaTrash, FaUserPlus, FaMagnifyingGlass, FaPeopleGroup, FaXmark } from 'react-icons/fa6';
import { useMgmt } from '../ManagementMenu';
import { fetchNui } from '@/utils/fetchNui';
import Select from '@/components/Select';
import { t } from '@/locale';
import { useEscapeClose } from '@/utils/escape';
import { useModalLayer } from '@/utils/layers';

interface OnlinePlayer {
  identifier: string;
  name: string;
  source: number;
}

interface HireResult {
  ok: boolean;
  jobSynced?: boolean;
  online?: boolean;
  reason?: string;
  message?: string;
}

interface Employee {
  id: number;
  identifier: string;
  display_name: string;
  role: string;
  commission_pct: number;
  hired_at: number;
}

interface ListResp {
  rows: Employee[];
  role: string | null;
  canHire: boolean;
  canSetCommission: boolean;
  roles: string[];
  defaultPct: number;
  maxPct: number;
}

export default function Employees() {
  const { dealershipKey } = useMgmt();
  const [data, setData]   = useState<ListResp | null>(null);
  const [hireOpen, setHireOpen] = useState(false);
  const [banner, setBanner] = useState<{ msg: string; bad?: boolean } | null>(null);

  const reload = async () => {
    const resp = await fetchNui<ListResp>('mgmt:employees:list', { key: dealershipKey });
    if (resp) setData(resp);
  };

  useEffect(() => { if (dealershipKey) reload(); }, [dealershipKey]); // eslint-disable-line

  if (!data) return null;

  const flash = (msg: string, bad?: boolean) => {
    setBanner({ msg, bad });
    setTimeout(() => setBanner(null), 5000);
  };

  const onFire = async (e: Employee) => {
    if (e.role === 'owner') return;
    const resp = await fetchNui<HireResult | boolean>('mgmt:employees:fire',
      { key: dealershipKey, identifier: e.identifier });
    const ok = typeof resp === 'boolean' ? resp : !!resp?.ok;
    if (ok) {
      flash(t('mgmt.employees.fired', e.display_name || e.identifier));
      reload();
    } else if (typeof resp === 'object' && resp?.reason) {
      flash(resp.reason, true);
    }
  };

  const onChangeRole = async (e: Employee, role: string) => {
    if (e.role === 'owner') return;
    const ok = await fetchNui<boolean>('mgmt:employees:setRole',
      { key: dealershipKey, identifier: e.identifier, role });
    if (ok) {
      flash(t('mgmt.employees.role_set', e.display_name || e.identifier, role));
      reload();
    }
  };

  const onChangeCommission = async (e: Employee, pct: number) => {
    if (e.role === 'owner') return;
    const ok = await fetchNui<boolean>('mgmt:employees:setCommission',
      { key: dealershipKey, identifier: e.identifier, pct });
    if (ok) reload();
  };

  const COLS = 'grid-cols-[2.4fr_1.2fr_140px_120px]';

  return (
    <div className="flex flex-col gap-4">
      <div className="ox-section-head">
        <span className="ox-section-icon"><FaPeopleGroup size={13} /></span>
        {t('mgmt.tabs.employees')}
        <span className="ox-section-sub">{t('mgmt.employees.count', data.rows.length)}</span>
        {data.canHire && (
          <button type="button" onClick={() => setHireOpen(true)} className="ox-btn-mini-primary ml-2">
            <FaUserPlus size={11} /> {t('mgmt.employees.hire')}
          </button>
        )}
      </div>

      {banner && (
        <div className={`animate-fade-in ${banner.bad ? 'ox-note-danger' : 'ox-note-success'}`}>
          {banner.msg}
        </div>
      )}

      <div className={`ox-table-head grid ${COLS} gap-3`}>
        <span>{t('table.name')}</span>
        <span>{t('table.role')}</span>
        <span className="text-right">{t('table.commission')}</span>
        <span className="text-right">{t('table.action')}</span>
      </div>

      {data.rows.length === 0 ? (
        <div className="ox-empty">
          <span className="ox-empty-icon"><FaPeopleGroup size={18} /></span>
          <span className="ox-empty-title">{t('mgmt.employees.count', 0)}</span>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {data.rows.map((e) => (
            <div key={e.identifier} className={`ox-row grid ${COLS}`}>
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-ox-bright truncate">{e.display_name || e.identifier}</span>
                <span className="text-[11.5px] font-mono text-ox-dim truncate">{e.identifier}</span>
              </div>
              {e.role === 'owner' ? (
                <span className="ox-chip-bright w-fit">{t('mgmt.employees.owner_role')}</span>
              ) : (
                <Select
                  size="sm" disabled={!data.canHire} className="w-[170px] capitalize"
                  value={e.role} onChange={(v) => onChangeRole(e, v)}
                  aria-label={t('mgmt.employees.role_aria')}
                  options={data.roles.map((r) => ({ value: r, label: r }))}
                />
              )}
              <div className="flex justify-end">
                {e.role === 'owner' ? (
                  <span className="text-ox-dim text-[13px]">—</span>
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    <input type="number" min={0} max={data.maxPct} defaultValue={e.commission_pct}
                           onBlur={(ev) => onChangeCommission(e, parseInt(ev.target.value, 10) || 0)}
                           disabled={!data.canSetCommission}
                           className="ox-input-cell w-[62px]" />
                    <span className="text-[12px] font-bold text-ox-dim">%</span>
                  </span>
                )}
              </div>
              <div className="flex justify-end">
                {e.role !== 'owner' && data.canHire ? (
                  <button type="button" onClick={() => onFire(e)} className="ox-btn-mini-danger">
                    <FaTrash size={10} /> {t('mgmt.employees.fire')}
                  </button>
                ) : <span className="text-[12px] text-ox-dim">—</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      <>
        {hireOpen && (
          <HireModal key="hire" dealershipKey={dealershipKey}
                     roles={data.roles}
                     defaultPct={data.defaultPct}
                     maxPct={data.maxPct}
                     onClose={() => setHireOpen(false)}
                     onHired={async (res) => {
                       await reload();
                       setHireOpen(false);
                       if (res?.message) flash(res.message, !res.ok || res.jobSynced === false);
                     }} />
        )}
      </>
    </div>
  );
}

interface HireProps {
  dealershipKey: string;
  roles: string[];
  defaultPct: number;
  maxPct: number;
  onClose: () => void;
  onHired: (res: HireResult) => Promise<void>;
}

function HireModal(p: HireProps) {
  const [tab, setTab]               = useState<'online' | 'manual'>('online');
  const [online, setOnline]         = useState<OnlinePlayer[]>([]);
  const [picked, setPicked]         = useState<OnlinePlayer | null>(null);
  const [q, setQ]                   = useState('');
  const [manualId, setManualId]     = useState('');
  const [manualName, setManualName] = useState('');
  const [role, setRole]             = useState(p.roles[0] || 'employee');
  const [pct, setPct]               = useState(p.defaultPct);
  const [busy, setBusy]             = useState(false);
  const [err, setErr]               = useState('');

  // Fetch the online list once on open. Cheap call (no DB), and the modal
  // closes within seconds anyway, so we don't bother polling.
  useEffect(() => {
    (async () => {
      const resp = await fetchNui<OnlinePlayer[]>('mgmt:employees:onlinePlayers',
        { key: p.dealershipKey });
      if (Array.isArray(resp)) setOnline(resp);
    })();
  }, [p.dealershipKey]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return online;
    return online.filter((o) =>
      (o.name || '').toLowerCase().includes(term)
      || o.identifier.toLowerCase().includes(term)
      || String(o.source).includes(term),
    );
  }, [online, q]);

  const onSubmit = async () => {
    setErr('');
    let identifier = '', name = '';
    if (tab === 'online') {
      if (!picked) { setErr(t('picker.pick_error')); return; }
      identifier = picked.identifier;
      name = picked.name;
    } else {
      if (!manualId.trim()) { setErr(t('mgmt.employees.identifier_required')); return; }
      identifier = manualId.trim();
      name = manualName.trim() || identifier;
    }
    setBusy(true);
    const resp = await fetchNui<HireResult | boolean>('mgmt:employees:hire', {
      key: p.dealershipKey, identifier, name, role, commission: pct,
    });
    setBusy(false);
    const result: HireResult = typeof resp === 'boolean'
      ? { ok: resp }
      : (resp || { ok: false });
    if (!result.ok) { setErr(result.reason || result.message || t('mgmt.employees.hire_failed')); return; }
    await p.onHired(result);
  };

  useEscapeClose(true, p.onClose);
  const { isTop } = useModalLayer(true);

  return createPortal(
    <div className={`fixed inset-0 z-30 flex items-center justify-center animate-fade-in transition-opacity duration-150 ${
           isTop ? '' : '!opacity-0 pointer-events-none'}`}
         onClick={p.onClose}>
      <div className="ox-panel ox-window w-[580px] flex flex-col max-h-[900px] animate-pop-in"
           onClick={(e) => e.stopPropagation()}>
        <div className="ox-head shrink-0 flex items-start justify-between gap-4 px-6 py-4">
          <div className="ox-titles flex-1">
            <span className="ox-title !text-[18px]">{t('mgmt.employees.hire_title')}</span>
            <span className="ox-subtitle">{t('mgmt.employees.hire_subtitle')}</span>
          </div>
          <button type="button" onClick={p.onClose} aria-label={t('common.close')} className="ox-icon-btn shrink-0">
            <FaXmark size={15} />
          </button>
        </div>

        <div className="ox-body ox-stack flex-1 min-h-0 overflow-y-auto gap-4 px-6 py-5">
          {/* Tab switcher */}
          <div className="ox-seg w-full">
            {(['online', 'manual'] as const).map((t2) => (
              <button key={t2} type="button" onClick={() => setTab(t2)}
                      className={`ox-seg-btn flex-1 ${tab === t2 ? 'is-active' : ''}`}>
                {t2 === 'online' ? t('picker.online_tab', online.length) : t('picker.manual_tab')}
              </button>
            ))}
          </div>

          {tab === 'online' && (
            <Field label={t('picker.search_label_id')}>
              <div className="relative">
                <FaMagnifyingGlass size={12}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-ox-dim" />
                <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="…"
                       className="ox-input-slim !pl-9" />
              </div>
              <div className="ox-well ox-stack mt-2 gap-1 max-h-[260px] overflow-y-auto p-1.5">
                {filtered.length === 0 && (
                  <span className="text-[13px] text-ox-dim px-2.5 py-3 text-center">
                    {online.length === 0 ? t('picker.none_online') : t('picker.no_match')}
                  </span>
                )}
                {filtered.map((o) => (
                  <button key={o.identifier + ':' + o.source} type="button"
                          onClick={() => setPicked(o)}
                          className={`ox-row grid grid-cols-[1fr_auto] w-full text-left !py-2 ${
                            picked?.identifier === o.identifier ? 'is-active' : ''
                          }`}>
                    <div className="flex flex-col min-w-0">
                      <span className="font-bold text-ox-bright truncate">{o.name}</span>
                      <span className="text-[11.5px] font-mono text-ox-dim truncate">{o.identifier}</span>
                    </div>
                    <span className="text-[11px] font-mono font-bold text-ox-dim whitespace-nowrap self-center">
                      {t('common.id_label', o.source)}
                    </span>
                  </button>
                ))}
              </div>
            </Field>
          )}

          {tab === 'manual' && (
            <>
              <Field label={t('picker.identifier_label')}>
                <input type="text" value={manualId} onChange={(e) => setManualId(e.target.value)}
                       placeholder={t('picker.identifier_ph')}
                       className="ox-input-slim font-mono font-bold" />
              </Field>
              <Field label={t('picker.display_name_label')}>
                <input type="text" value={manualName} onChange={(e) => setManualName(e.target.value)}
                       placeholder={t('common.name_ph')}
                       className="ox-input-slim" />
              </Field>
            </>
          )}

          <div className="ox-divider-soft" />

          <div className="grid grid-cols-2 gap-4">
            <Field label={t('table.role')}>
              <Select
                size="md" className="w-full !h-10"
                value={role} onChange={setRole}
                aria-label={t('table.role')}
                options={p.roles.map((r) => ({ value: r, label: r }))}
              />
            </Field>
            <Field label={t('mgmt.employees.commission_max', p.maxPct)}>
              <input type="number" min={0} max={p.maxPct} value={pct}
                     onChange={(e) => setPct(parseInt(e.target.value, 10) || 0)}
                     className="ox-input-slim font-mono font-bold tabular-nums" />
            </Field>
          </div>

          {err && <div className="ox-note-danger animate-fade-in font-bold">{err}</div>}
        </div>

        <div className="ox-foot shrink-0 flex justify-end gap-2.5 px-6 py-4">
          <button type="button" onClick={p.onClose} className="ox-btn">
            {t('common.cancel')}
          </button>
          <button type="button" disabled={busy} onClick={onSubmit} className="ox-btn-blue">
            <FaUserPlus size={12} />
            {busy ? t('mgmt.employees.hiring') : t('mgmt.employees.hire')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="ox-label">{label}</span>
      {children}
    </div>
  );
}
