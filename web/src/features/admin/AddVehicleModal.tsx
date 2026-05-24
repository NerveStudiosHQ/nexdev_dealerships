import { useMemo, useState } from 'react';
import { fetchNui } from '@/utils/fetchNui';
import type { AdminVehicleRow } from '@/types';

interface Props {
  categories: string[];
  dealerships: string[];
  lotCategories: Record<string, string[]>;     // lot key -> categories it sells
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

const blank = (cat: string): AdminVehicleRow => ({
  model: '', name: '', brand: 'Generic',
  price: 25000, category: cat, dealerships: [], origin: 'override',
});

const computeEligible = (
  category: string,
  lotCategories: Record<string, string[]>,
  allLots: string[],
): string[] => {
  if (lotCategories && Object.keys(lotCategories).length > 0) {
    return allLots.filter((k) => (lotCategories[k] || []).includes(category)).sort();
  }
  return [...allLots].sort();
};

const setEqual = (a: string[], b: string[]) => {
  if (a.length !== b.length) return false;
  const sa = new Set(a);
  for (const x of b) if (!sa.has(x)) return false;
  return true;
};

export default function AddVehicleModal({ categories, dealerships, lotCategories, onClose, onSaved }: Props) {
  const [r, setR]       = useState<AdminVehicleRow>(blank(categories[0] || 'sedans'));
  const [busy, setBusy] = useState(false);
  const [err, setErr]   = useState<string>('');

  const eligible = useMemo(
    () => computeEligible(r.category, lotCategories, dealerships),
    [r.category, lotCategories, dealerships],
  );

  // Default to "every eligible lot selected" so a fresh vehicle is sold
  // everywhere its category goes — this matches what the table will
  // display the moment the row is saved with an empty allowlist.
  const [selected, setSelected] = useState<string[]>(() => [...eligible]);

  const onCategoryChange = (next: string) => {
    const nextEligible = computeEligible(next, lotCategories, dealerships);
    setR({ ...r, category: next });
    setSelected(nextEligible);
  };

  const toggleLot = (k: string) => {
    if (!eligible.includes(k)) return;
    setSelected((cur) =>
      cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k].sort(),
    );
  };

  const onSave = async () => {
    setErr('');
    if (!r.model.trim()) { setErr('Spawn code is required.'); return; }
    setBusy(true);
    const allowlist = setEqual(selected, eligible) ? [] : selected;
    const ok = await fetchNui<boolean>('admin:save', {
      ...r,
      model: r.model.trim().toLowerCase(),
      dealerships: allowlist,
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
          <select value={r.category} onChange={(e) => onCategoryChange(e.target.value)}
                  className="bg-black border border-white/15 rounded-md px-2 py-2 text-[13px] font-semibold text-ox-bright capitalize outline-none focus:border-white/40">
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Price ($)">
          <Number value={r.price} onChange={(v) => setR({ ...r, price: v })} />
        </Field>
      </div>

      <Field label="Sold at"
             hint="Toggle off any lots that shouldn't sell this vehicle. Greyed-out chips don't carry this category.">
        <div className="flex flex-wrap gap-1.5">
          {dealerships.length === 0 && (
            <span className="text-[12px] text-ox-subtle">No dealerships configured.</span>
          )}
          {dealerships.map((k) => {
            const isEligible = eligible.includes(k);
            const isActive   = selected.includes(k);
            return (
              <ChipTri key={k} label={k} active={isActive} disabled={!isEligible}
                       onClick={() => toggleLot(k)} />
            );
          })}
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

// Tri-state chip: active / inactive / disabled. The disabled state means the
// lot's Categories don't include the vehicle's category — clicking won't add
// it to the sell-list and the chip is muted to make that obvious.
function ChipTri({ label, active, disabled, onClick }:
  { label: string; active: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
            title={disabled ? "This lot's Categories don't include this vehicle's category." : undefined}
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition-colors ${
              disabled
                ? 'bg-transparent text-ox-subtle/40 border-white/5 cursor-not-allowed line-through'
                : active
                  ? 'bg-ox-bright text-ox-bg border-white'
                  : 'bg-transparent text-ox-text border-white/15 hover:border-white/40'
            }`}>
      {label}
    </button>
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
