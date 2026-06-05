import { useState } from 'react';
import { FaPencil, FaTrash } from 'react-icons/fa6';
import { fetchNui } from '@/utils/fetchNui';
import { useAdmin } from './VehiclesView';
import ConfirmDialog from '@/components/ConfirmDialog';
import type { AdminVehicleRow } from '@/types';

const setEqual = (a: string[], b: string[]) => {
  if (a.length !== b.length) return false;
  const sa = new Set(a);
  for (const x of b) if (!sa.has(x)) return false;
  return true;
};

const fmt = (n: number) => n.toLocaleString('en-US');

interface Props {
  rows: AdminVehicleRow[];
  onEdit: (row: AdminVehicleRow) => void;
}

export default function VehicleTable({ rows, onEdit }: Props) {
  const { reload } = useAdmin();
  const [pendingDelete, setPendingDelete] = useState<AdminVehicleRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [toggling, setToggling] = useState<string>('');

  const askDelete = (row: AdminVehicleRow) => setPendingDelete(row);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setBusy(true);
    const ok = await fetchNui<boolean>('admin:delete', { model: pendingDelete.model });
    setBusy(false);
    setPendingDelete(null);
    if (ok) await reload();
  };

  // Inline per-row dealership toggle. Sends an explicit allowlist when the
  // resulting set is a strict subset of `eligible`; omits the field when the
  // toggle puts the vehicle back at every eligible lot. Empty allowlist is a
  // valid state and means "sells nowhere".
  const onToggleLot = async (row: AdminVehicleRow, lot: string) => {
    const eligible = row.eligible || [];
    if (!eligible.includes(lot)) return;
    const current = row.dealerships || [];
    const next = current.includes(lot)
      ? current.filter((k) => k !== lot)
      : [...current, lot].sort();

    setToggling(`${row.model}:${lot}`);
    const payload: Record<string, unknown> = {
      model:    row.model,
      name:     row.name,
      brand:    row.brand,
      price:    row.price,
      category: row.category,
      // Preserve the build override — the server reads `minBuild` as the
      // override and would otherwise reset it to "auto" on this save.
      minBuild: row.minBuildOverride || 0,
    };
    if (setEqual(next, eligible)) {
      // Don't include the key — server reads "any eligible lot".
    } else {
      payload.dealerships = next;
    }
    const ok = await fetchNui<boolean>('admin:save', payload);
    if (ok) await reload();
    setToggling('');
  };

  return (
    <>
    <ConfirmDialog
      open={pendingDelete !== null}
      destructive
      busy={busy}
      title={`Delete ${pendingDelete?.name || pendingDelete?.model || 'vehicle'}?`}
      message={
        pendingDelete?.origin === 'static'
          ? `This will tombstone "${pendingDelete?.model}" so it stays gone after a restart, even though it exists in shared/vehicles.lua. You can re-add it via the Add button later.`
          : `This will remove "${pendingDelete?.model}" from the catalog. You can re-add it via the Add button later.`
      }
      confirmLabel="Delete"
      onCancel={() => setPendingDelete(null)}
      onConfirm={confirmDelete}
    />
    <table className="w-full table-fixed border-collapse">
      <colgroup>
        <col style={{ width: '25%' }} />   {/* Vehicle */}
        <col style={{ width: '11%' }} />   {/* Spawn Code */}
        <col style={{ width: '24%' }} />   {/* Dealerships (now chips) */}
        <col style={{ width: '10%' }} />   {/* Category */}
        <col style={{ width: '9%'  }} />   {/* Build */}
        <col style={{ width: '11%' }} />   {/* Price */}
        <col style={{ width: '60px' }} />  {/* Edit */}
        <col style={{ width: '70px' }} />  {/* Delete */}
      </colgroup>

      <thead>
        <tr className="border-b border-dashed border-white/10 text-[10px] font-bold uppercase tracking-[0.08em] text-ox-subtle/80">
          <th className="text-left  px-3 py-2">Vehicle</th>
          <th className="text-left  px-3 py-2">Spawn code</th>
          <th className="text-left  px-3 py-2">Sold at <span className="font-normal normal-case tracking-normal text-ox-subtle/60">(click to toggle)</span></th>
          <th className="text-left  px-3 py-2">Category</th>
          <th className="text-left  px-3 py-2">Build</th>
          <th className="text-right px-3 py-2">Price</th>
          <th />
          <th />
        </tr>
      </thead>

      <tbody>
        {rows.length === 0 && (
          <tr>
            <td colSpan={8} className="text-[13px] text-ox-subtle font-medium px-3 py-6 text-center">
              No vehicles match your filter.
            </td>
          </tr>
        )}

        {rows.map((r) => (
          <tr key={r.model}
              className="border-b border-white/5 hover:bg-white/[0.03] text-[13px]">
            <td className="px-3 py-2.5 truncate">
              <span className="font-bold text-ox-bright">
                {r.brand && r.brand !== 'Generic' ? `${r.brand} ${r.name || r.model}` : (r.name || r.model)}
              </span>
            </td>
            <td className="px-3 py-2.5 truncate text-[12px] font-mono text-ox-subtle">
              {r.model}
            </td>
            <td className="px-3 py-2.5 text-[12px]">
              {(!r.eligible || r.eligible.length === 0) ? (
                <span className="text-ox-subtle/40">no eligible lots</span>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {r.eligible.map((k) => {
                    const active = (r.dealerships || []).includes(k);
                    const isToggling = toggling === `${r.model}:${k}`;
                    return (
                      <button key={k}
                              type="button"
                              disabled={isToggling}
                              onClick={() => onToggleLot(r, k)}
                              title={active ? `Click to remove ${k}` : `Click to add ${k}`}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors whitespace-nowrap ${
                                active
                                  ? 'bg-ox-bright text-ox-bg border-white'
                                  : 'bg-transparent text-ox-subtle border-white/15 hover:border-white/40 hover:text-ox-text line-through decoration-white/20'
                              } ${isToggling ? 'opacity-50' : ''}`}>
                        {k}
                      </button>
                    );
                  })}
                </div>
              )}
            </td>
            <td className="px-3 py-2.5 truncate text-ox-subtle font-medium capitalize">
              {r.category}
            </td>
            <td className="px-3 py-2.5 text-[12px] font-mono whitespace-nowrap">
              {(r.minBuild ?? 0) <= 0 ? (
                <span className="text-ox-subtle/40">—</span>
              ) : r.supported === false ? (
                <span className="text-amber-300 font-bold"
                      title={`Needs build ${r.minBuild}; this server can't run it`}>
                  ⚠ b{r.minBuild}
                </span>
              ) : (
                <span className="text-ox-subtle"
                      title={(r.minBuildOverride ?? 0) > 0 ? 'Manual override' : 'From built-in list'}>
                  b{r.minBuild}{(r.minBuildOverride ?? 0) > 0 ? '*' : ''}
                </span>
              )}
            </td>
            <td className="px-3 py-2.5 truncate text-right font-mono font-bold text-ox-bright whitespace-nowrap">
              ${fmt(r.price)}
            </td>
            <td className="px-1 py-2.5 text-center">
              <button type="button" onClick={() => onEdit(r)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[12px] font-bold text-ox-bright hover:opacity-80 transition-opacity">
                <FaPencil size={11} /> Edit
              </button>
            </td>
            <td className="px-1 py-2.5 text-center">
              <button type="button" onClick={() => askDelete(r)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[12px] font-bold text-red-300 hover:text-red-200 transition-colors">
                <FaTrash size={11} /> Delete
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
    </>
  );
}

