import { useEffect, useState } from 'react';
import { FaTrash, FaUserPlus } from 'react-icons/fa6';
import { useMgmt } from '../ManagementMenu';
import { fetchNui } from '@/utils/fetchNui';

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

  const reload = async () => {
    const resp = await fetchNui<ListResp>('mgmt:employees:list', { key: dealershipKey });
    if (resp) setData(resp);
  };

  useEffect(() => { if (dealershipKey) reload(); }, [dealershipKey]); // eslint-disable-line

  if (!data) return null;

  const onFire = async (e: Employee) => {
    if (e.role === 'owner') return;
    const ok = await fetchNui<boolean>('mgmt:employees:fire', { key: dealershipKey, identifier: e.identifier });
    if (ok) reload();
  };

  const onChangeRole = async (e: Employee, role: string) => {
    if (e.role === 'owner') return;
    const ok = await fetchNui<boolean>('mgmt:employees:setRole', { key: dealershipKey, identifier: e.identifier, role });
    if (ok) reload();
  };

  const onChangeCommission = async (e: Employee, pct: number) => {
    if (e.role === 'owner') return;
    const ok = await fetchNui<boolean>('mgmt:employees:setCommission', { key: dealershipKey, identifier: e.identifier, pct });
    if (ok) reload();
  };

  return (
    <div className="flex flex-col gap-3 pt-2">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-bold text-ox-subtle">{data.rows.length} employees</span>
        {data.canHire && (
          <button type="button" onClick={() => setHireOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-bold bg-blue-500 hover:bg-blue-400 text-white">
            <FaUserPlus size={11} /> Hire
          </button>
        )}
      </div>

      <div className="grid grid-cols-[2fr_1fr_1fr_auto] gap-2 text-[11px] font-bold text-ox-subtle px-2">
        <span>Name</span>
        <span>Role</span>
        <span>Commission</span>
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
              <span className="ox-chip">Owner</span>
            ) : (
              <select value={e.role} disabled={!data.canHire}
                      onChange={(ev) => onChangeRole(e, ev.target.value)}
                      className="bg-black border border-white/15 rounded-md px-2 py-1 text-[12px] font-semibold text-ox-bright outline-none focus:border-white/40 disabled:opacity-50">
                {data.roles.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            )}
            {e.role === 'owner' ? (
              <span className="text-ox-subtle/40 text-[12px]">—</span>
            ) : (
              <input type="number" min={0} max={data.maxPct} defaultValue={e.commission_pct}
                     onBlur={(ev) => onChangeCommission(e, parseInt(ev.target.value, 10) || 0)}
                     disabled={!data.canSetCommission}
                     className="bg-black border border-white/15 rounded-md px-2 py-1 text-[12px] font-mono text-ox-bright outline-none w-16 disabled:opacity-50" />
            )}
            {e.role !== 'owner' && data.canHire ? (
              <button type="button" onClick={() => onFire(e)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-red-500/15 border border-red-400/40 text-red-200 hover:bg-red-500/25">
                <FaTrash size={10} /> Fire
              </button>
            ) : <span />}
          </div>
        ))}
      </div>

      {hireOpen && (
        <HireModal dealershipKey={dealershipKey}
                   roles={data.roles}
                   defaultPct={data.defaultPct}
                   maxPct={data.maxPct}
                   onClose={() => setHireOpen(false)}
                   onHired={async () => { await reload(); setHireOpen(false); }} />
      )}
    </div>
  );
}

interface HireProps {
  dealershipKey: string;
  roles: string[];
  defaultPct: number;
  maxPct: number;
  onClose: () => void;
  onHired: () => Promise<void>;
}

function HireModal(p: HireProps) {
  const [identifier, setIdentifier] = useState('');
  const [name, setName]             = useState('');
  const [role, setRole]             = useState(p.roles[0] || 'employee');
  const [pct, setPct]               = useState(p.defaultPct);
  const [busy, setBusy]             = useState(false);
  const [err, setErr]               = useState('');

  const onSubmit = async () => {
    setErr('');
    if (!identifier.trim()) { setErr('Identifier required.'); return; }
    setBusy(true);
    const ok = await fetchNui<boolean>('mgmt:employees:hire', {
      key: p.dealershipKey,
      identifier: identifier.trim(),
      name: name.trim() || identifier.trim(),
      role,
      commission: pct,
    });
    setBusy(false);
    if (ok) await p.onHired(); else setErr('Hire failed.');
  };

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.7)' }}>
      <div className="ox-panel p-5 w-[420px] flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-[16px] font-bold text-ox-bright">Hire employee</span>
          <button type="button" onClick={p.onClose} className="text-ox-subtle hover:text-ox-bright text-[18px] font-bold">×</button>
        </div>
        <Field label="Identifier (citizenid / steam / license)">
          <input type="text" value={identifier} onChange={(e) => setIdentifier(e.target.value)}
                 className="bg-black border border-white/15 rounded-md px-3 py-2 text-[13px] font-mono font-bold text-ox-bright outline-none focus:border-white/40" />
        </Field>
        <Field label="Display name (optional)">
          <input type="text" value={name} onChange={(e) => setName(e.target.value)}
                 className="bg-black border border-white/15 rounded-md px-3 py-2 text-[13px] font-semibold text-ox-bright outline-none focus:border-white/40" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Role">
            <select value={role} onChange={(e) => setRole(e.target.value)}
                    className="bg-black border border-white/15 rounded-md px-2 py-2 text-[13px] font-semibold text-ox-bright outline-none focus:border-white/40">
              {p.roles.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </Field>
          <Field label={`Commission (% — max ${p.maxPct})`}>
            <input type="number" min={0} max={p.maxPct} value={pct}
                   onChange={(e) => setPct(parseInt(e.target.value, 10) || 0)}
                   className="bg-black border border-white/15 rounded-md px-3 py-2 text-[13px] font-mono font-bold text-ox-bright outline-none focus:border-white/40" />
          </Field>
        </div>
        {err && <span className="text-[12px] font-bold text-red-300">{err}</span>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={p.onClose}
                  className="px-3 py-2 rounded-md text-[13px] font-bold text-ox-text border border-white/15 hover:border-white/40">Cancel</button>
          <button type="button" disabled={busy} onClick={onSubmit}
                  className="px-4 py-2 rounded-md text-[13px] font-bold bg-blue-500 hover:bg-blue-400 text-white">
            {busy ? 'Hiring…' : 'Hire'}
          </button>
        </div>
      </div>
    </div>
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
