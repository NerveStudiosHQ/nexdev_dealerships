import { useMemo, useState } from 'react';
import { fetchNui } from '@/utils/fetchNui';
import type { AdminVehicleRow } from '@/types';
import { Modal, Field, Text, Number as NumberInput, BuildField } from './AddVehicleModal';
import ConfirmDialog from '@/components/ConfirmDialog';

interface Props {
  row: AdminVehicleRow;
  categories: string[];
  dealerships: string[];                       // every configured lot key
  lotCategories: Record<string, string[]>;     // lot key -> categories the lot sells
  knownBuilds: Array<{ build: number; label: string }>;
  serverBuild: number;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

// "Lots eligible to sell this category" — used to decide which chips can be
// toggled. Falls back to row.eligible (server-provided) if the lot map is
// empty, then to "every lot" so older servers still let the user click.
const computeEligible = (
  category: string,
  rowEligible: string[] | undefined,
  lotCategories: Record<string, string[]>,
  allLots: string[],
): string[] => {
  if (lotCategories && Object.keys(lotCategories).length > 0) {
    return allLots.filter((k) => (lotCategories[k] || []).includes(category)).sort();
  }
  if (rowEligible && rowEligible.length > 0) return [...rowEligible].sort();
  return [...allLots].sort();
};

const setEqual = (a: string[], b: string[]) => {
  if (a.length !== b.length) return false;
  const sa = new Set(a);
  for (const x of b) if (!sa.has(x)) return false;
  return true;
};

export default function EditVehicleModal(p: Props) {
  const [r, setR]       = useState<AdminVehicleRow>(p.row);
  const eligible = useMemo(
    () => computeEligible(r.category, r.eligible, p.lotCategories, p.dealerships),
    [r.category, r.eligible, p.lotCategories, p.dealerships],
  );

  // What "selected" means: lots this vehicle should sell at after save.
  // Initialized from the computed dealerships column (the same set the
  // table shows), so the modal stops disagreeing with the table on open.
  const [selected, setSelected] = useState<string[]>(() =>
    [...(p.row.dealerships || [])].sort(),
  );
  const [busy, setBusy] = useState(false);
  const [err, setErr]   = useState('');

  const toggleLot = (k: string) => {
    if (!eligible.includes(k)) return;          // chip is disabled for non-matching lots
    setSelected((cur) =>
      cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k].sort(),
    );
  };

  const onSave = async () => {
    setErr('');
    setBusy(true);
    // "selected matches every eligible lot" → no restriction, omit the field
    // so the server treats it as "sell at any eligible lot" (the unrestricted
    // default). Otherwise send the explicit allowlist — including the empty
    // [] case, which the server now interprets as "sells nowhere".
    const payload: Record<string, unknown> = { ...r };
    // Server reads `minBuild` as the per-vehicle override (0 = built-in map).
    // r.minBuild is the effective value, so send the override explicitly.
    payload.minBuild = r.minBuildOverride || 0;
    if (setEqual(selected, eligible)) {
      delete payload.dealerships;
    } else {
      payload.dealerships = selected;
    }
    const ok = await fetchNui<boolean>('admin:save', payload);
    setBusy(false);
    if (ok) await p.onSaved(); else setErr('Save failed.');
  };

  const [confirmOpen, setConfirmOpen] = useState(false);
  const onConfirmDelete = async () => {
    setBusy(true);
    const ok = await fetchNui<boolean>('admin:delete', { model: r.model });
    setBusy(false);
    setConfirmOpen(false);
    if (ok) await p.onSaved();
  };

  return (
    <Modal onClose={p.onClose} title={`Edit ${r.model}`} wide>
      <Field label="Display name">
        <Text value={r.name} onChange={(v) => setR({ ...r, name: v })} />
      </Field>
      <Field label="Brand">
        <Text value={r.brand} onChange={(v) => setR({ ...r, brand: v })} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Category">
          <select value={r.category}
                  onChange={(e) => {
                    const next = e.target.value;
                    // The eligible set changes with the category, so drop
                    // selections that don't make sense anymore. Surviving
                    // lots stay selected so the admin doesn't lose a
                    // carefully curated subset to a typo'd category click.
                    const nextEligible = computeEligible(next, undefined, p.lotCategories, p.dealerships);
                    setR({ ...r, category: next });
                    setSelected((cur) => cur.filter((k) => nextEligible.includes(k)));
                  }}
                  className="bg-black border border-white/15 rounded-md px-2 py-2 text-[13px] font-semibold text-ox-bright capitalize outline-none focus:border-white/40">
            {p.categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Price ($)">
          <NumberInput value={r.price} onChange={(v) => setR({ ...r, price: v })} />
        </Field>
        <BuildField value={r.minBuildOverride ?? 0}
                    onChange={(v) => setR({ ...r, minBuildOverride: v })}
                    knownBuilds={p.knownBuilds} serverBuild={p.serverBuild}
                    autoBuild={(r.minBuildOverride ?? 0) > 0 ? undefined : r.minBuild} />
      </div>

      <Field label="Sold at"
             hint="Toggle off any lots that shouldn't sell this vehicle. Greyed-out chips don't carry this category — change Category above or update the lot's config in shared/locations.lua.">
        <div className="flex flex-wrap gap-1.5">
          {p.dealerships.map((k) => {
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

      <div className="flex justify-between gap-2 pt-1">
        {r.origin === 'override' ? (
          <button type="button" disabled={busy} onClick={() => setConfirmOpen(true)}
                  className="px-3 py-2 rounded-md text-[13px] font-bold border border-red-400/40 text-red-200 bg-red-500/10 hover:bg-red-500/20 transition-colors">
            Delete override
          </button>
        ) : <span />}
        <div className="flex gap-2">
          <button type="button" onClick={p.onClose}
                  className="ox-btn">
            Cancel
          </button>
          <button type="button" disabled={busy} onClick={onSave}
                  className="ox-btn-blue">
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        destructive
        busy={busy}
        title={`Delete ${r.name || r.model}?`}
        message={`This removes the override for "${r.model}". You can re-add it via the Add button later.`}
        confirmLabel="Delete"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={onConfirmDelete}
      />
    </Modal>
  );
}

// Tri-state chip: active / inactive / disabled. Reuses the same look-and-feel
// as the base Chip, with a muted, click-blocked style when the lot can't sell
// this vehicle's category.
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
