import * as React from 'react';
import { createPortal } from 'react-dom';
import { useMemo, useState } from 'react';
import { FaXmark } from 'react-icons/fa6';
import { fetchNui } from '@/utils/fetchNui';
import Select from '@/components/Select';
import { t } from '@/locale';
import { useEscapeClose } from '@/utils/escape';
import { useModalLayer } from '@/utils/layers';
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
    if (!r.model.trim()) { setErr(t('admin.spawn_required')); return; }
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
    if (ok) await onSaved(); else setErr(t('mgmt.save_failed'));
  };

  return (
    <Modal onClose={onClose} title={t('admin.add_title')} subtitle={t('admin.add_subtitle')} wide>
      <div className="grid grid-cols-2 gap-x-4 gap-y-4">
        <Field label={t('admin.spawn_code')}>
          <Text value={r.model}
                onChange={(v) => setR({ ...r, model: v.toLowerCase().replace(/\s/g, '') })}
                placeholder="adder" mono />
        </Field>
        <Field label={t('admin.display_name')}>
          <Text value={r.name} onChange={(v) => setR({ ...r, name: v })} placeholder="Adder" />
        </Field>
        <Field label={t('table.brand')}>
          <Text value={r.brand} onChange={(v) => setR({ ...r, brand: v })} placeholder="Truffade" />
        </Field>
        <Field label={t('table.category')}>
          <Select
            size="md" capitalize className="w-full"
            value={r.category} onChange={onCategoryChange}
            aria-label={t('table.category')}
            options={categories.map((c) => ({ value: c, label: c }))}
          />
        </Field>
        <Field label={t('admin.price_label')}>
          <Number value={r.price} onChange={(v) => setR({ ...r, price: v })} />
        </Field>
        <BuildField value={r.minBuildOverride ?? 0}
                    onChange={(v) => setR({ ...r, minBuildOverride: v })}
                    knownBuilds={knownBuilds} serverBuild={serverBuild} />
      </div>

      <div className="ox-divider-soft" />

      <Field label={t('admin.sold_at')}
             hint={t('admin.sold_at_hint')}>
        <div className="ox-well flex flex-wrap gap-1.5 p-2.5">
          {dealerships.length === 0 && (
            <span className="text-[13px] text-ox-dim px-1 py-1">{t('admin.no_dealerships')}</span>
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

      {err && <div className="ox-note-danger animate-fade-in font-bold">{err}</div>}

      <div className="flex justify-end gap-2.5 pt-1">
        <button type="button" onClick={onClose} className="ox-btn">
          {t('common.cancel')}
        </button>
        <button type="button" disabled={busy} onClick={onSave} className="ox-btn-blue">
          {busy ? t('common.saving') : t('common.save')}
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
            title={disabled ? t('admin.chip_disabled_title') : undefined}
            className={`ox-toggle ox-toggle-sm ${active ? 'is-active' : ''} ${disabled ? 'is-disabled' : ''}`}>
      {label}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Shared modal primitives (also used by EditVehicleModal / ImportModal).
// Exported so the other admin modals can reuse them without duplicating styles.
// ---------------------------------------------------------------------------
export function Modal({ onClose, title, subtitle, children, wide }:
  { onClose: () => void; title: string; subtitle?: string; children: React.ReactNode; wide?: boolean }) {
  // ESC closes the modal — keeps the modal mass equivalent to other panels
  // in the app (Finance, Management, Dealership browse all bind ESC).
  useEscapeClose(true, onClose);
  const { isTop } = useModalLayer(true);

  // Portal to the screen root: the parent panel hides itself while a dialog
  // layer is open, so the dialog must not live inside the panel's DOM tree.
  return createPortal(
    <div className={`fixed inset-0 z-30 flex items-center justify-center animate-fade-in transition-opacity duration-150 ${
           isTop ? '' : '!opacity-0 pointer-events-none'}`}
         onClick={onClose}>
      <div className={`ox-panel ox-window flex flex-col max-h-[900px] animate-pop-in ${wide ? 'w-[660px]' : 'w-[520px]'}`}
           onClick={(e) => e.stopPropagation()}>
        {/* Sticky header so the title stays visible while the body scrolls. */}
        <div className="ox-head shrink-0 flex items-start justify-between gap-4 px-6 py-4">
          <div className="ox-titles flex-1">
            <span className="ox-title !text-[18px]">{title}</span>
            {subtitle && <span className="ox-subtitle">{subtitle}</span>}
          </div>
          <button type="button" onClick={onClose} aria-label={t('common.close')}
                  className="ox-icon-btn shrink-0">
            <FaXmark size={15} />
          </button>
        </div>
        {/* Body */}
        <div className="ox-body ox-stack flex-1 min-h-0 gap-4 px-6 py-5 overflow-y-auto">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}

export function Field({ label, hint, children }:
  { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="ox-label">{label}</span>
      {children}
      {hint && <span className="ox-hint">{hint}</span>}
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
    <Field label={t('build.min_label')}
           hint={
             value > 0
               ? t('build.hint_override')
               : autoBuild && autoBuild > 0
                 ? t('build.hint_auto_known', autoBuild)
                 : t('build.hint_auto')
           }>
      <Select<number>
        size="md" className="w-full"
        value={value} onChange={onChange}
        aria-label={t('build.min_label')}
        options={[
          { value: 0, label: t('build.auto_option') },
          ...(isCustom ? [{ value, label: t('build.custom_option', value) }] : []),
          ...knownBuilds.map((b) => ({ value: b.build, label: `b${b.build} — ${b.label}` })),
        ]}
      />
      {unsupported && (
        <span className="text-[11px] font-bold text-amber-300 leading-snug">
          {t('build.warn_server', serverBuild)}
        </span>
      )}
    </Field>
  );
}

export function Chip({ label, active, onClick }:
  { label: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
            className={`ox-toggle ox-toggle-sm ${active ? 'is-active' : ''}`}>
      {label}
    </button>
  );
}
