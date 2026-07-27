import { useState } from 'react';
import { FaCar, FaPencil, FaTrash } from 'react-icons/fa6';
import { fetchNui } from '@/utils/fetchNui';
import { useAdmin } from './VehiclesView';
import ConfirmDialog from '@/components/ConfirmDialog';
import { t } from '@/locale';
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
      title={t('admin.delete_title', pendingDelete?.name || pendingDelete?.model || t('common.vehicle_lc'))}
      message={
        pendingDelete?.origin === 'static'
          ? t('admin.delete_static_msg', pendingDelete?.model ?? '')
          : t('admin.delete_override_msg', pendingDelete?.model ?? '')
      }
      confirmLabel={t('common.delete')}
      onCancel={() => setPendingDelete(null)}
      onConfirm={confirmDelete}
    />
    <table className="w-full table-fixed border-collapse">
      <colgroup>
        <col style={{ width: '23%' }} />   {/* Vehicle */}
        <col style={{ width: '10%' }} />   {/* Spawn Code */}
        <col style={{ width: '22%' }} />   {/* Dealerships (now chips) */}
        <col style={{ width: '10%' }} />   {/* Category */}
        <col style={{ width: '8%'  }} />   {/* Build */}
        <col style={{ width: '11%' }} />   {/* Price */}
        <col style={{ width: '92px' }} />  {/* Edit */}
        <col style={{ width: '100px' }} /> {/* Delete */}
      </colgroup>

      <thead className="sticky top-0 z-10">
        <tr>
          <th className="ox-th text-left">{t('table.vehicle')}</th>
          <th className="ox-th text-left">{t('table.spawn_code')}</th>
          <th className="ox-th text-left">
            {t('admin.sold_at')} <span className="font-medium normal-case tracking-normal text-ox-dim">{t('admin.click_toggle')}</span>
          </th>
          <th className="ox-th text-left">{t('table.category')}</th>
          <th className="ox-th text-left">{t('table.build')}</th>
          <th className="ox-th text-right">{t('table.price')}</th>
          <th className="ox-th" />
          <th className="ox-th" />
        </tr>
      </thead>

      <tbody>
        {rows.length === 0 && (
          <tr>
            <td colSpan={8} className="px-3 py-8">
              <div className="ox-empty">
                <span className="ox-empty-icon"><FaCar size={17} /></span>
                <span className="ox-empty-title">{t('admin.no_match')}</span>
              </div>
            </td>
          </tr>
        )}

        {rows.map((r) => (
          <tr key={r.model}
              className="border-b border-[#2c2e33] hover:bg-[#212226] transition-colors text-[14px]">
            <td className="px-3 py-3 truncate">
              <span className="font-bold text-ox-bright">
                {r.brand && r.brand !== 'Generic' ? `${r.brand} ${r.name || r.model}` : (r.name || r.model)}
              </span>
            </td>
            <td className="px-3 py-3 truncate text-[13px] font-mono text-ox-muted">
              {r.model}
            </td>
            <td className="px-3 py-3 text-[13px]">
              {(!r.eligible || r.eligible.length === 0) ? (
                <span className="text-ox-dim">{t('admin.no_eligible')}</span>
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
                              title={active ? t('admin.chip_remove', k) : t('admin.chip_add', k)}
                              className={`ox-toggle !h-6 !px-2 !text-[11px] !rounded-[6px] ${
                                active ? 'is-active' : 'line-through decoration-white/25'
                              } ${isToggling ? 'opacity-50' : ''}`}>
                        {k}
                      </button>
                    );
                  })}
                </div>
              )}
            </td>
            <td className="px-3 py-3 truncate text-ox-muted font-medium capitalize">
              {r.category}
            </td>
            <td className="px-3 py-3 text-[13px] font-mono whitespace-nowrap">
              {(r.minBuild ?? 0) <= 0 ? (
                <span className="text-ox-dim">—</span>
              ) : r.supported === false ? (
                <span className="text-amber-300 font-bold"
                      title={t('build.cant_run', r.minBuild ?? 0)}>
                  ⚠ b{r.minBuild}
                </span>
              ) : (
                <span className="text-ox-muted"
                      title={(r.minBuildOverride ?? 0) > 0 ? t('build.manual_override') : t('build.from_builtin')}>
                  b{r.minBuild}{(r.minBuildOverride ?? 0) > 0 ? '*' : ''}
                </span>
              )}
            </td>
            <td className="px-3 py-3 truncate text-right font-mono font-bold text-ox-bright whitespace-nowrap tabular-nums">
              ${fmt(r.price)}
            </td>
            <td className="px-1 py-3 text-center">
              <button type="button" onClick={() => onEdit(r)} className="ox-btn-mini">
                <FaPencil size={10} /> {t('common.edit')}
              </button>
            </td>
            <td className="px-1 py-3 text-center">
              <button type="button" onClick={() => askDelete(r)} className="ox-btn-mini-danger">
                <FaTrash size={10} /> {t('common.delete')}
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
    </>
  );
}

