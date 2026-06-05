import * as React from 'react';
import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { fetchNui } from '@/utils/fetchNui';
import { overlayFade, dialogPop } from '@/utils/motion';
import type { AdminVehicleRow } from '@/types';

interface Props {
  categories: string[];
  dealerships: string[];
  lotCategories: Record<string, string[]>;     // lot key -> categories it sells
  knownBuilds: Array<{ build: number; label: string }>;
  serverBuild: number;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

const blank = (cat: string): AdminVehicleRow => ({
  model: '', name: '', brand: 'Generic',
  price: 25000, category: cat, dealerships: [], minBuildOverride: 0, origin: 'override',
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

export default function AddVehicleModal({ categories, dealerships, lotCategories, knownBuilds, serverBuild, onClose, onSaved }: Props) {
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
    // "selected matches every eligible lot" → no restriction, omit the field
    // (server treats absent as "sell everywhere"). Otherwise send an explicit
    // allowlist — including [] which the server reads as "sells nowhere".
    const payload: Record<string, unknown> = {
      ...r,
      model: r.model.trim().toLowerCase(),
      // The server reads `minBuild` as the per-vehicle override (0 = use the
      // built-in map). r.minBuild is the *effective* value, so send the
      // override explicitly.
      minBuild: r.minBuildOverride || 0,
    };
    if (setEqual(selected, eligible)) {
      delete payload.dealerships;
    } else {
      payload.dealerships = selected;
    }
    const ok = await fetchNui<boolean>('admin:save', payload);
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
        <BuildField value={r.minBuildOverride ?? 0}
                    onChange={(v) => setR({ ...r, minBuildOverride: v })}
                    knownBuilds={knownBuilds} serverBuild={serverBuild} />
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

      {err && <span className="text-[12px] font-bold text-red-300 animate-fade-in">{err}</span>}

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onClose}
                className="ox-btn">
          Cancel
        </button>
        <button type="button" disabled={busy} onClick={onSave}
                className="ox-btn-blue">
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
  // ESC closes the modal — keeps the modal mass equivalent to other panels
  // in the app (Finance, Management, Dealership browse all bind ESC).
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <motion.div className="absolute inset-0 z-30 flex items-center justify-center"
         style={{ background: 'rgba(0,0,0,0.72)' }}
         onClick={onClose}
         {...overlayFade}>
      <motion.div className={`ox-panel flex flex-col max-h-[88vh] ${wide ? 'w-[560px]' : 'w-[440px]'} max-w-[92vw]`}
           onClick={(e) => e.stopPropagation()}
           {...dialogPop}>
        {/* Sticky header so the title stays visible while the body scrolls. */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-white/10">
          <span className="text-[15px] font-bold text-ox-bright tracking-tight truncate">{title}</span>
          <button type="button" onClick={onClose} aria-label="Close"
                  className="w-7 h-7 rounded-md flex items-center justify-center text-ox-subtle hover:text-ox-bright hover:bg-white/10 transition-colors text-[18px] font-bold leading-none">
            ×
          </button>
        </div>
        {/* Body */}
        <div className="flex flex-col gap-3.5 px-5 py-4 overflow-y-auto">
          {children}
        </div>
      </motion.div>
    </motion.div>
  );
}

export function Field({ label, hint, children }:
  { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="ox-label">{label}</span>
      {children}
      {hint && <span className="text-[10px] font-medium text-ox-subtle/80 leading-snug">{hint}</span>}
    </div>
  );
}

export function Text({ value, onChange, placeholder, mono }:
  { value: string; onChange: (v: string) => void; placeholder?: string; mono?: boolean }) {
  return (
    <input type="text" value={value} placeholder={placeholder}
           onChange={(e) => onChange(e.target.value)}
           className={`ox-input-slim ${mono ? 'font-mono font-bold' : ''}`} />
  );
}

export function Number({ value, onChange }:
  { value: number; onChange: (v: number) => void }) {
  return (
    <input type="number" min={0} value={value}
           onChange={(e) => onChange(parseInt(e.target.value, 10) || 0)}
           className="ox-input-slim font-mono font-bold tabular-nums" />
  );
}

// Minimum-game-build picker. `value` is the per-vehicle OVERRIDE (0 = "use the
// built-in shared/vehicle_builds.lua map"). `autoBuild` is the map-derived build
// for this model when no override is set, shown so the admin knows the default.
export function BuildField({ value, onChange, knownBuilds, serverBuild, autoBuild }:
  { value: number; onChange: (v: number) => void;
    knownBuilds: Array<{ build: number; label: string }>; serverBuild: number; autoBuild?: number }) {
  const effective   = value > 0 ? value : (autoBuild || 0);
  const unsupported = effective > 0 && serverBuild > 0 && serverBuild < effective;
  const isCustom    = value > 0 && !knownBuilds.some((b) => b.build === value);
  return (
    <Field label="Minimum game build"
           hint={
             value > 0
               ? 'Forced override. Set to “Auto” to fall back to the built-in DLC list.'
               : autoBuild && autoBuild > 0
                 ? `Auto — the built-in list marks this as b${autoBuild}.`
                 : 'Auto — most vehicles need no override (base game / addon = always available).'
           }>
      <select value={value}
              onChange={(e) => onChange(parseInt(e.target.value, 10) || 0)}
              className="bg-black border border-white/15 rounded-md px-2 py-2 text-[13px] font-semibold text-ox-bright outline-none focus:border-white/40">
        <option value={0}>Auto (built-in list)</option>
        {isCustom && <option value={value}>b{value} (custom)</option>}
        {knownBuilds.map((b) => (
          <option key={b.build} value={b.build}>b{b.build} — {b.label}</option>
        ))}
      </select>
      {unsupported && (
        <span className="text-[10px] font-bold text-amber-300 leading-snug">
          ⚠ This server runs b{serverBuild}; this vehicle won’t spawn until sv_enforceGameBuild is raised.
        </span>
      )}
    </Field>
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
