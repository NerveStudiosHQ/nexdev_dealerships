import { useEffect, useState } from 'react';
import { fetchNui } from '@/utils/fetchNui';
import type { AdminImportPreview } from '@/types';
import { Modal, Field } from './AddVehicleModal';

type Source = 'auto' | 'qb' | 'qbox' | 'esx';
type Mode   = 'append' | 'overwrite';

const SOURCES: Array<{ value: Source; label: string }> = [
  { value: 'auto', label: 'Auto-detect from active framework' },
  { value: 'qb',   label: 'QBCore — qb-core/shared/vehicles.lua' },
  { value: 'qbox', label: 'Qbox — qbx_core/shared/vehicles.lua' },
  { value: 'esx',  label: 'ESX — vehicles MySQL table' },
];

interface Props {
  framework: string;
  onClose: () => void;
  onImported: () => Promise<void> | void;
}

export default function ImportModal({ framework, onClose, onImported }: Props) {
  const [source, setSource]   = useState<Source>('auto');
  const [mode, setMode]       = useState<Mode>('append');
  const [preview, setPreview] = useState<AdminImportPreview | null>(null);
  const [busy, setBusy]       = useState(false);
  const [result, setResult]   = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    setPreview(null); setResult(null);
    (async () => {
      const resp = await fetchNui<AdminImportPreview>('admin:importPreview', { source });
      if (!cancelled) setPreview(resp || { available: false });
    })();
    return () => { cancelled = true; };
  }, [source]);

  const onApply = async () => {
    setBusy(true);
    const n = await fetchNui<number>('admin:importApply', { source, mode });
    setBusy(false);
    setResult(n || 0);
    if (n && n > 0) await onImported();
  };

  // Just an info hint shown in the button label — the click is never gated.
  const willProcess = preview?.available
    ? (mode === 'overwrite' ? (preview.total ?? 0) : (preview.newCount ?? 0))
    : null;

  return (
    <Modal onClose={onClose} title="Import vehicles" wide>
      <Field label="Import from">
        <select value={source} onChange={(e) => setSource(e.target.value as Source)}
                className="bg-black border border-white/15 rounded-md px-2 py-2 text-[13px] font-semibold text-ox-bright outline-none focus:border-white/40">
          {SOURCES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.value === 'auto' && framework ? `${s.label} (current: ${framework})` : s.label}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Import behaviour">
        <div className="flex flex-col gap-2">
          <Radio label="Append — only add models that aren't already in the catalog"
                 checked={mode === 'append'} onChange={() => setMode('append')} />
          <Radio label="Overwrite — replace every existing entry with the imported one"
                 checked={mode === 'overwrite'} onChange={() => setMode('overwrite')} />
        </div>
      </Field>

      {/* Preview summary */}
      {preview && !preview.available && (
        <div className="flex flex-col gap-1.5 text-[12px] font-semibold text-red-300 bg-red-500/10 border border-red-400/30 rounded-md px-3 py-2">
          <span className="font-bold">Source unavailable</span>
          {preview.reason && (
            <span className="font-normal text-red-200/90">
              <code className="text-ox-text font-mono">{preview.reason}</code>
            </span>
          )}
          <span className="font-normal text-red-200/70 leading-snug">
            Make sure the resource is started and the vehicle catalog file (or the <code className="text-ox-text">vehicles</code> MySQL table) is reachable. Server console has more detail.
          </span>
        </div>
      )}
      {preview?.available && (
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Total" value={preview.total ?? 0} />
          <Stat label="New" value={preview.newCount ?? 0} accent />
          <Stat label="Existing" value={preview.existing ?? 0} />
        </div>
      )}

      {result !== null && (
        <span className={`text-[12px] font-bold ${result > 0 ? 'text-emerald-300' : 'text-ox-subtle'}`}>
          {result > 0
            ? `${mode === 'overwrite' ? 'Updated/added' : 'Imported'} ${result} vehicles.`
            : 'Nothing to import.'}
        </span>
      )}

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onClose}
                className="px-3 py-2 rounded-md text-[13px] font-bold text-ox-text border border-white/15 hover:border-white/40 transition-colors">
          Cancel
        </button>
        <button type="button" disabled={busy} onClick={onApply}
                className="px-4 py-2 rounded-md text-[13px] font-bold bg-blue-500 hover:bg-blue-400 text-white transition-colors disabled:opacity-40">
          {busy
            ? 'Importing…'
            : (willProcess && willProcess > 0)
                ? `Import (${willProcess})`
                : 'Import'}
        </button>
      </div>
    </Modal>
  );
}

function Radio({ label, checked, onChange }:
  { label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex items-start gap-2 cursor-pointer text-[12px] font-semibold text-ox-text">
      <input type="radio" checked={checked} onChange={onChange}
             className="mt-0.5 accent-blue-400" />
      <span>{label}</span>
    </label>
  );
}

function Stat({ label, value, accent }:
  { label: string; value: number; accent?: boolean }) {
  return (
    <div className="ox-card px-3 py-2 flex flex-col gap-0.5">
      <span className="text-[10px] font-bold text-ox-subtle">{label}</span>
      <span className={`text-[18px] font-mono font-bold ${accent ? 'text-ox-bright' : 'text-ox-text'}`}>
        {value.toLocaleString('en-US')}
      </span>
    </div>
  );
}
