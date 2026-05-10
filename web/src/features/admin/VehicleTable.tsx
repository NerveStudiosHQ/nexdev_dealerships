import { useState } from 'react';
import { FaPencil, FaTrash } from 'react-icons/fa6';
import { fetchNui } from '@/utils/fetchNui';
import { useAdmin } from './VehiclesView';
import ConfirmDialog from '@/components/ConfirmDialog';
import type { AdminVehicleRow } from '@/types';

const fmt = (n: number) => n.toLocaleString('en-US');

interface Props {
  rows: AdminVehicleRow[];
  onEdit: (row: AdminVehicleRow) => void;
}

export default function VehicleTable({ rows, onEdit }: Props) {
  const { reload } = useAdmin();
  const [pendingDelete, setPendingDelete] = useState<AdminVehicleRow | null>(null);
  const [busy, setBusy] = useState(false);

  const askDelete = (row: AdminVehicleRow) => setPendingDelete(row);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setBusy(true);
    const ok = await fetchNui<boolean>('admin:delete', { model: pendingDelete.model });
    setBusy(false);
    setPendingDelete(null);
    if (ok) await reload();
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
        <col style={{ width: '36%' }} />   {/* Vehicle */}
        <col style={{ width: '14%' }} />   {/* Spawn Code */}
        <col style={{ width: '18%' }} />   {/* Dealerships */}
        <col style={{ width: '12%' }} />   {/* Category */}
        <col style={{ width: '12%' }} />   {/* Price */}
        <col style={{ width: '60px' }} />  {/* Edit */}
        <col style={{ width: '70px' }} />  {/* Delete */}
      </colgroup>

      <thead>
        <tr className="border-b border-white/10 text-[11px] font-bold text-ox-subtle">
          <th className="text-left  px-3 py-2 font-bold">Vehicle</th>
          <th className="text-left  px-3 py-2 font-bold">Spawn Code</th>
          <th className="text-left  px-3 py-2 font-bold">Dealerships</th>
          <th className="text-left  px-3 py-2 font-bold">Category</th>
          <th className="text-right px-3 py-2 font-bold">Price</th>
          <th />
          <th />
        </tr>
      </thead>

      <tbody>
        {rows.length === 0 && (
          <tr>
            <td colSpan={7} className="text-[13px] text-ox-subtle font-medium px-3 py-6 text-center">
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
            <td className="px-3 py-2.5 truncate text-[12px] text-ox-text">
              {r.dealerships && r.dealerships.length > 0
                ? r.dealerships.join(', ')
                : <span className="text-ox-subtle/40">—</span>}
            </td>
            <td className="px-3 py-2.5 truncate text-ox-subtle font-medium capitalize">
              {r.category}
            </td>
            <td className="px-3 py-2.5 truncate text-right font-mono font-bold text-ox-bright whitespace-nowrap">
              ${fmt(r.price)}
            </td>
            <td className="px-1 py-2.5 text-center">
              <button type="button" onClick={() => onEdit(r)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[12px] font-bold text-blue-300 hover:text-blue-200 transition-colors">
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

