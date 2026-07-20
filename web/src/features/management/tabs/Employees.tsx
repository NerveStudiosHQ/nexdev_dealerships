import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FaTrash, FaUserPlus, FaMagnifyingGlass } from 'react-icons/fa6';
import { useMgmt } from '../ManagementMenu';
import { fetchNui } from '@/utils/fetchNui';
import { overlayFade, dialogPop } from '@/utils/motion';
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

  return (
    <div className="flex flex-col gap-3 pt-2">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-bold text-ox-subtle">{t('mgmt.employees.count', data.rows.length)}</span>
        {data.canHire && (
          <button type="button" onClick={() => setHireOpen(true)}
                  className="ox-btn-blue !px-3 !py-1.5 !text-[12px]">
            <FaUserPlus size={11} /> {t('mgmt.employees.hire')}
          </button>
        )}
      </div>

      {banner && (
        <div className={`text-[12px] font-medium border rounded-md px-3 py-2 animate-fade-in ${
          banner.bad
            ? 'text-red-200 bg-red-500/10 border-red-400/40'
            : 'text-emerald-200 bg-emerald-500/10 border-emerald-400/40'
        }`}>
          {banner.msg}
        </div>
      )}

      <div className="grid grid-cols-[2fr_1fr_1fr_auto] gap-2 text-[11px] font-bold text-ox-subtle px-2">
        <span>{t('table.name')}</span>
        <span>{t('table.role')}</span>
        <span>{t('table.commission')}</span>
        <span></span>
      </div>

      <div className="flex flex-col gap-1.5">
        {data.rows.map((e) => (
          <div key={e.identifier} className="ox-card grid grid-cols-[2fr_1fr_1fr_auto] gap-2 items-center px-3 py-2 text-[13px]">
            <div className="flex flex-col min-w-0">
              <span className="font-bold text-ox-bright truncate">{e.display_name || e.identifier}</span>
              <span className="text-[10px] font-mono text-ox-subtle truncate">{e.identifier}</span>
            </div>
            {e.role === 'owner' ? (
              <span className="ox-chip">{t('mgmt.employees.owner_role')}</span>
            ) : (
              <Select
                size="sm" disabled={!data.canHire}
                value={e.role} onChange={(v) => onChangeRole(e, v)}
                aria-label={t('mgmt.employees.role_aria')}
                options={data.roles.map((r) => ({ value: r, label: r }))}
              />
            )}
            {e.role === 'owner' ? (
              <span className="text-ox-subtle/40 text-[12px]">—</span>
            ) : (
              <input type="number" min={0} max={data.maxPct} defaultValue={e.commission_pct}
                     onBlur={(ev) => onChangeCommission(e, parseInt(ev.target.value, 10) || 0)}
                     disabled={!data.canSetCommission}
                     className="bg-[#25262b] border border-[#373a40] rounded-md px-2 py-1 text-[12px] font-mono text-ox-bright outline-none w-16 disabled:opacity-50" />
            )}
            {e.role !== 'owner' && data.canHire ? (
              <button type="button" onClick={() => onFire(e)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-red-500/15 border border-red-400/40 text-red-200 hover:bg-red-500/25">
                <FaTrash size={10} /> {t('mgmt.employees.fire')}
              </button>
            ) : <span />}
          </div>
        ))}
      </div>

      <AnimatePresence>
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
      </AnimatePresence>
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
  useModalLayer(true);

  return createPortal(
    <motion.div className="fixed inset-0 z-30 flex items-center justify-center"
         style={{ background: 'rgba(0,0,0,0.72)' }}
         onClick={p.onClose}
         {...overlayFade}>
      <motion.div className="ox-panel p-5 w-[520px] flex flex-col gap-3 max-h-[950px]"
           onClick={(e) => e.stopPropagation()}
           {...dialogPop}>
        <div className="flex items-center justify-between">
          <span className="text-[16px] font-bold text-ox-bright">{t('mgmt.employees.hire_title')}</span>
          <button type="button" onClick={p.onClose} className="text-ox-subtle hover:text-ox-bright text-[18px] font-bold">×</button>
        </div>

        {/* Tab switcher */}
        <div className="flex gap-1.5">
          {(['online', 'manual'] as const).map((t2) => (
            <button key={t2} type="button" onClick={() => setTab(t2)}
                    className={`flex-1 px-3 py-1.5 rounded-md text-[12px] font-bold border capitalize transition-colors ${
                      tab === t2
                        ? 'bg-ox-bright text-ox-bg border-white'
                        : 'bg-transparent text-ox-text border-[#373a40] hover:border-white/40'
                    }`}>
              {t2 === 'online' ? t('picker.online_tab', online.length) : t('picker.manual_tab')}
            </button>
          ))}
        </div>

        {tab === 'online' && (
          <Field label={t('picker.search_label_id')}>
            <div className="relative">
              <FaMagnifyingGlass size={12}
                className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-ox-subtle" />
              <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="…"
                     className="w-full bg-[#25262b] border border-[#373a40] rounded-md pl-9 pr-3 py-2 text-[13px] font-semibold text-ox-bright placeholder:text-ox-subtle outline-none focus:border-white/40" />
            </div>
            <div className="mt-2 flex flex-col gap-1 max-h-[240px] overflow-y-auto pr-1 -mr-1">
              {filtered.length === 0 && (
                <span className="text-[12px] text-ox-subtle px-2 py-2">
                  {online.length === 0 ? t('picker.none_online') : t('picker.no_match')}
                </span>
              )}
              {filtered.map((o) => (
                <button key={o.identifier + ':' + o.source} type="button"
                        onClick={() => setPicked(o)}
                        className={`text-left px-3 py-2 rounded-md border text-[13px] transition-colors ${
                          picked?.identifier === o.identifier
                            ? 'bg-[#2c2e33] border-white/45'
                            : 'bg-transparent border-[#2c2e33] hover:border-[#5c5f66]'
                        }`}>
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex flex-col min-w-0">
                      <span className="font-bold text-ox-bright truncate">{o.name}</span>
                      <span className="text-[11px] font-mono text-ox-subtle truncate">{o.identifier}</span>
                    </div>
                    <span className="text-[10px] font-mono text-ox-subtle whitespace-nowrap">{t('common.id_label', o.source)}</span>
                  </div>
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
                     className="bg-[#25262b] border border-[#373a40] rounded-md px-3 py-2 text-[13px] font-mono font-bold text-ox-bright outline-none focus:border-white/40" />
            </Field>
            <Field label={t('picker.display_name_label')}>
              <input type="text" value={manualName} onChange={(e) => setManualName(e.target.value)}
                     placeholder={t('common.name_ph')}
                     className="bg-[#25262b] border border-[#373a40] rounded-md px-3 py-2 text-[13px] font-semibold text-ox-bright outline-none focus:border-white/40" />
            </Field>
          </>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field label={t('table.role')}>
            <Select
              size="md" className="w-full"
              value={role} onChange={setRole}
              aria-label={t('table.role')}
              options={p.roles.map((r) => ({ value: r, label: r }))}
            />
          </Field>
          <Field label={t('mgmt.employees.commission_max', p.maxPct)}>
            <input type="number" min={0} max={p.maxPct} value={pct}
                   onChange={(e) => setPct(parseInt(e.target.value, 10) || 0)}
                   className="bg-[#25262b] border border-[#373a40] rounded-md px-3 py-2 text-[13px] font-mono font-bold text-ox-bright outline-none focus:border-white/40" />
          </Field>
        </div>

        {err && <span className="text-[12px] font-bold text-red-300 animate-fade-in">{err}</span>}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={p.onClose}
                  className="ox-btn">
            {t('common.cancel')}
          </button>
          <button type="button" disabled={busy} onClick={onSubmit}
                  className="ox-btn-blue">
            {busy ? t('mgmt.employees.hiring') : t('mgmt.employees.hire')}
          </button>
        </div>
      </motion.div>
    </motion.div>,
    document.body
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-bold text-ox-subtle">{label}</span>
      {children}
    </div>
  );
}
