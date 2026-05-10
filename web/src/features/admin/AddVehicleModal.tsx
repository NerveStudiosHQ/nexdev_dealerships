import { useState } from 'react';
import { fetchNui } from '@/utils/fetchNui';
import type { AdminVehicleRow } from '@/types';

interface Props {
  categories: string[];
  dealerships: string[];
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

const blank = (cat: string): AdminVehicleRow => ({
  model: '', name: '', brand: 'Generic',
  price: 25000, category: cat, dealerships: [], origin: 'override',
});

export default function AddVehicleModal({ categories, dealerships, onClose, onSaved }: Props) {
  const [r, setR]       = useState<AdminVehicleRow>(blank(categories[0] || 'sedans'));
  const [busy, setBusy] = useState(false);
  const [err, setErr]   = useState<string>('');

  const toggleLot = (k: string) => {
    setR((cur) => ({
      ...cur,
      dealerships: cur.dealerships.includes(k)
        ? cur.dealerships.filter((x) => x !== k)
        : [...cur.dealerships, k],
    }));
  };

  const onSave = async () => {
    setErr('');
    if (!r.model.trim()) { setErr('Spawn code is required.'); return; }
    setBusy(true);
    const ok = await fetchNui<boolean>('admin:save', {
      ...r, model: r.model.trim().toLowerCase(),
    });
    setBusy(false);
    if (ok) await onSaved(); else setErr('Save failed.');
  };

  return (
    <Modal onClose={onClose} title="Add vehicle" wide>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Spawn code">
          <Text value={r.model}
                onChange={(v) => setR({ ...r, model: v.toLowerCase().replace(/\s/g, '') })}
                placeholder="adder" mono />
        </Field>
        <Field label="Display name">
          <Text value={r.name} onChange={(v) => setR({ ...r, name: v })} placeholder="Adder" />
        </Field>
        <Field label="Brand">
          <Text value={r.brand} onChange={(v) => setR({ ...r, brand: v })} placeholder="Truffade" />
        </Field>
        <Field label="Category">
          <select value={r.category} onChange={(e) => setR({ ...r, category: e.target.value })}
                  className="bg-black border border-white/15 rounded-md px-2 py-2 text-[13px] font-semibold text-ox-bright capitalize outline-none focus:border-white/40">
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Price ($)">
          <Number value={r.price} onChange={(v) => setR({ ...r, price: v })} />
        </Field>
      </div>

      <Field label="Sold at"
             hint="Leave empty to sell at any lot whose Categories include this vehicle's category.">
        <div className="flex flex-wrap gap-1.5">
          {dealerships.length === 0 && (
            <span className="text-[12px] text-ox-subtle">No dealerships configured.</span>
          )}
          {dealerships.map((k) => (
            <Chip key={k} label={k} active={r.dealerships.includes(k)} onClick={() => toggleLot(k)} />
          ))}
        </div>
      </Field>

      {err && <span className="text-[12px] font-bold text-red-300">{err}</span>}

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onClose}
                className="px-3 py-2 rounded-md text-[13px] font-bold text-ox-text border border-white/15 hover:border-white/40 transition-colors">
          Cancel
        </button>
        <button type="button" disabled={busy} onClick={onSave}
                className="px-4 py-2 rounded-md text-[13px] font-bold bg-blue-500 hover:bg-blue-400 text-white transition-colors">
          {busy ? 'Saving…' : 'Save'}
        </button>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Shared modal primitives (also used by EditVehicleModal / ImportModal).
// Exported so the other admin modals can reuse them without duplicating styles.
// ---------------------------------------------------------------------------
export function Modal({ onClose, title, children, wide }:
  { onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center animate-fade-in"
         style={{ background: 'rgba(0,0,0,0.7)' }}>
      <div className={`ox-panel p-5 flex flex-col gap-4 max-h-[88vh] overflow-y-auto ${wide ? 'w-[520px]' : 'w-[420px]'}`}>
        <div className="flex items-center justify-between">
          <span className="text-[16px] font-bold text-ox-bright">{title}</span>
          <button type="button" onClick={onClose}
                  className="text-[20px] font-bold text-ox-subtle hover:text-ox-bright transition-colors leading-none">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, hint, children }:
  { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[12px] font-bold text-ox-subtle">{label}</span>
      {children}
      {hint && <span className="text-[10px] font-medium text-ox-subtle leading-snug">{hint}</span>}
    </div>
  );
}

export function Text({ value, onChange, placeholder, mono }:
  { value: string; onChange: (v: string) => void; placeholder?: string; mono?: boolean }) {
  return (
    <input type="text" value={value} placeholder={placeholder}
           onChange={(e) => onChange(e.target.value)}
           className={`bg-black border border-white/15 rounded-md px-3 py-2 text-[13px] font-semibold text-ox-bright outline-none focus:border-white/40 ${mono ? 'font-mono font-bold' : ''}`} />
  );
}

export function Number({ value, onChange }:
  { value: number; onChange: (v: number) => void }) {
  return (
    <input type="number" min={0} value={value}
           onChange={(e) => onChange(parseInt(e.target.value, 10) || 0)}
           className="bg-black border border-white/15 rounded-md px-3 py-2 text-[13px] font-mono font-bold text-ox-bright tabular-nums outline-none focus:border-white/40" />
  );
}

export function Chip({ label, active, onClick }:
  { label: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition-colors ${
              active
                ? 'bg-ox-bright text-ox-bg border-white'
                : 'bg-transparent text-ox-text border-white/15 hover:border-white/40'
            }`}>
      {label}
    </button>
  );
}
