import { useState } from 'react';
import { fetchNui } from '@/utils/fetchNui';
import type { AdminVehicleRow } from '@/types';
import { Modal, Field, Text, Number as NumberInput, Chip } from './AddVehicleModal';
import ConfirmDialog from '@/components/ConfirmDialog';

interface Props {
  row: AdminVehicleRow;
  categories: string[];
  dealerships: string[];
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

export default function EditVehicleModal(p: Props) {
  // The chips edit the *allowlist* (what's stored in the DB), not the
  // computed display list (`dealerships`). Empty allowlist = "any lot
  // whose Categories include this vehicle's category".
  const [r, setR]       = useState<AdminVehicleRow>({
    ...p.row,
    allowlist: [...(p.row.allowlist || [])],
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr]   = useState('');

  const toggleLot = (k: string) => {
    setR((cur) => {
      const al = cur.allowlist || [];
      return {
        ...cur,
        allowlist: al.includes(k) ? al.filter((x) => x !== k) : [...al, k],
      };
    });
  };

  const onSave = async () => {
    setErr('');
    setBusy(true);
    // Server's sanitize() reads `entry.dealerships` for the allowlist,
    // so map our edited allowlist into that field on save.
    const ok = await fetchNui<boolean>('admin:save', {
      ...r,
      dealerships: r.allowlist || [],
    });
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
          <select value={r.category} onChange={(e) => setR({ ...r, category: e.target.value })}
                  className="bg-black border border-white/15 rounded-md px-2 py-2 text-[13px] font-semibold text-ox-bright capitalize outline-none focus:border-white/40">
            {p.categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Price ($)">
          <NumberInput value={r.price} onChange={(v) => setR({ ...r, price: v })} />
        </Field>
      </div>

      <Field label="Sold at"
             hint="Leave empty to sell at any lot whose Categories include this vehicle's category.">
        <div className="flex flex-wrap gap-1.5">
          {p.dealerships.map((k) => (
            <Chip key={k} label={k} active={(r.allowlist || []).includes(k)} onClick={() => toggleLot(k)} />
          ))}
        </div>
      </Field>

      {err && <span className="text-[12px] font-bold text-red-300">{err}</span>}

      <div className="flex justify-between gap-2 pt-1">
        {r.origin === 'override' ? (
          <button type="button" disabled={busy} onClick={() => setConfirmOpen(true)}
                  className="px-3 py-2 rounded-md text-[13px] font-bold border border-red-400/40 text-red-200 bg-red-500/10 hover:bg-red-500/20 transition-colors">
            Delete override
          </button>
        ) : <span />}
        <div className="flex gap-2">
          <button type="button" onClick={p.onClose}
                  className="px-3 py-2 rounded-md text-[13px] font-bold text-ox-text border border-white/15 hover:border-white/40 transition-colors">
            Cancel
          </button>
          <button type="button" disabled={busy} onClick={onSave}
                  className="px-4 py-2 rounded-md text-[13px] font-bold bg-blue-500 hover:bg-blue-400 text-white transition-colors">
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
