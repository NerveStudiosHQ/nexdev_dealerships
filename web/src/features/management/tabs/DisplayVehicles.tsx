import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FaCrosshairs, FaImages, FaLocationCrosshairs, FaXmark } from 'react-icons/fa6';
import { useMgmt } from '../ManagementMenu';
import { fetchNui } from '@/utils/fetchNui';
import { t } from '@/locale';
import { useEscapeClose } from '@/utils/escape';
import { useModalLayer } from '@/utils/layers';
import type { MgmtDisplayEntry } from '@/types';

const fmtCoord = (n: number) => Number(n).toFixed(2);

type PlaceModal = { mode: 'new' | 'reposition'; index: number; entry: MgmtDisplayEntry } | null;

export default function DisplayVehicles() {
  const { dealershipKey, reloadSnapshot } = useMgmt();
  const [items, setItems]   = useState<MgmtDisplayEntry[]>([]);
  const [editing, setEdit]  = useState<{ index: number; entry: MgmtDisplayEntry } | null>(null);
  const [placing, setPlacing] = useState<PlaceModal>(null);
  const [placeBusy, setPlaceBusy] = useState(false);

  // Each overlay dialog registers on the shared escape + layer stacks: Esc
  // closes the dialog first (not the whole menu), and the menu behind hides
  // itself while a dialog is up.
  useEscapeClose(!!placing, () => setPlacing(null));
  const placeLayer = useModalLayer(!!placing);
  useEscapeClose(!!editing, () => setEdit(null));
  const editLayer = useModalLayer(!!editing);

  const reload = async () => {
    const resp = await fetchNui<MgmtDisplayEntry[]>('mgmt:displayList', { key: dealershipKey });
    setItems(resp || []);
  };

  useEffect(() => { if (dealershipKey) reload(); }, [dealershipKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSave = async (index: number, entry: MgmtDisplayEntry) => {
    const ok = await fetchNui<boolean>('mgmt:displayUpsert', { key: dealershipKey, index, entry });
    if (ok) { await reload(); await reloadSnapshot(); setEdit(null); }
  };

  const onRemove = async (index: number) => {
    const ok = await fetchNui<boolean>('mgmt:displayRemove', { key: dealershipKey, index: index + 1 });
    if (ok) { await reload(); await reloadSnapshot(); }
  };

  const onUseMyPos = async () => {
    const c = await fetchNui<{ x: number; y: number; z: number; w: number }>('mgmt:myCoords');
    if (!editing || !c) return;
    setEdit({ index: editing.index, entry: { ...editing.entry, coords: c } });
  };

  // Hand control to Lua: NUI focus releases, ghost vehicle spawns, player
  // walks/rotates, ENTER confirms. The Lua callback persists via
  // mgmt:displayUpsert and broadcasts a sync that triggers a live respawn
  // on every client - no resource restart.
  const onConfirmPlace = async () => {
    if (!placing || !placing.entry.model) return;
    setPlaceBusy(true);
    const res = await fetchNui<{ ok: boolean }>('mgmt:placeDisplayVehicle', {
      key:    dealershipKey,
      model:  placing.entry.model,
      index:  placing.mode === 'reposition' ? placing.index + 1 : -1,
      colour: placing.entry.colour,
      rgb:    placing.entry.rgb,
    });
    setPlaceBusy(false);
    if (res?.ok) { setPlacing(null); await reload(); await reloadSnapshot(); }
  };

  const COLS = 'grid-cols-[1.2fr_2fr_auto_auto_auto]';

  return (
    <div className="flex flex-col gap-4">
      <div className="ox-section-head">
        <span className="ox-section-icon"><FaImages size={13} /></span>
        {t('mgmt.tabs.display')}
        <span className="ox-section-sub">{t('mgmt.display.count_line', items.length)}</span>
        {/* Both locale strings already carry their own "+", so no icons here. */}
        <div className="flex gap-1.5 ml-2">
          <button type="button"
                  onClick={() => setPlacing({ mode: 'new', index: -1, entry: { model: '', coords: { x: 0, y: 0, z: 0, w: 0 } } })}
                  className="ox-btn-mini-primary">
            {t('mgmt.display.place_world')}
          </button>
          <button type="button"
                  onClick={() => setEdit({ index: -1, entry: { model: '', coords: { x: 0, y: 0, z: 0, w: 0 } } })}
                  className="ox-btn-mini">
            {t('mgmt.display.add_manual')}
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="ox-empty">
          <span className="ox-empty-icon"><FaImages size={18} /></span>
          <span className="ox-empty-title">{t('mgmt.display.empty')}</span>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {items.map((e, i) => (
            <div key={i} className={`ox-row grid ${COLS}`}>
              <div className="flex flex-col min-w-0">
                <span className="font-mono font-bold text-ox-bright truncate">{e.model}</span>
                {e.colour && <span className="text-[11px] text-ox-dim">{t('mgmt.display.paint', e.colour[0], e.colour[1])}</span>}
                {e.rgb && <span className="text-[11px] text-ox-dim">{t('mgmt.display.rgb', e.rgb.join(', '))}</span>}
              </div>
              <span className="font-mono text-[12px] text-ox-muted tabular-nums truncate">
                {fmtCoord(e.coords.x)}, {fmtCoord(e.coords.y)}, {fmtCoord(e.coords.z)}
                <span className="text-ox-dim"> h={fmtCoord(e.coords.w)}</span>
              </span>
              <button type="button"
                      onClick={() => setPlacing({ mode: 'reposition', index: i, entry: e })}
                      className="ox-btn-mini-primary">
                <FaCrosshairs size={10} /> {t('mgmt.display.reposition')}
              </button>
              <button type="button" onClick={() => setEdit({ index: i, entry: e })}
                      className="ox-btn-mini">{t('common.edit')}</button>
              <button type="button" onClick={() => onRemove(i)} className="ox-btn-mini-danger">
                {t('common.remove')}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Place-in-world prompt. The Lua side hides the menu the moment we
          click Place; it reappears once the player confirms or cancels. */}
      {placing && createPortal(
        <div className={`fixed inset-0 z-20 flex items-center justify-center animate-fade-in transition-opacity duration-150 ${
             placeLayer.isTop ? '' : '!opacity-0 pointer-events-none'}`}>
          <div className="ox-panel ox-window w-[520px] flex flex-col animate-pop-in">
            <div className="ox-head flex items-center justify-between gap-3 px-6 py-4">
              <span className="text-[18px] font-bold text-ox-bright tracking-tight">
                {placing.mode === 'reposition' ? t('mgmt.display.reposition_title') : t('mgmt.display.place_title')}
              </span>
              <button type="button" onClick={() => setPlacing(null)} aria-label={t('common.cancel')}
                      className="ox-icon-btn"><FaXmark size={15} /></button>
            </div>

            <div className="ox-body ox-stack gap-4 px-6 py-5">
              <Field label={t('table.model')}>
                <input
                  type="text" placeholder="adder" autoFocus
                  disabled={placing.mode === 'reposition'}
                  value={placing.entry.model}
                  onChange={(e) => setPlacing({ ...placing, entry: { ...placing.entry, model: e.target.value.trim().toLowerCase() } })}
                  className="ox-input-slim !h-11 !text-[15px] font-mono font-bold"
                />
              </Field>

              <div className="ox-note flex-col !items-start gap-2.5">
                <span className="text-[12.5px] leading-relaxed">
                  {t('mgmt.display.place_hint', placing.entry.model || t('common.vehicle_lc'))}
                </span>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 text-[11.5px] font-semibold">
                  <Hint keys={[t('placement.walk')]} label={t('placement.to_position')} />
                  <Hint keys={['Q', 'E']} label={t('placement.rotate_lc')} />
                  <Hint keys={['←', '→']} label={t('placement.fine_lc')} />
                  <Hint keys={['↑', '↓']} label={t('placement.height_lc')} />
                  <Hint keys={['ENTER']} label={t('placement.confirm_lc')} tone="good" />
                  <Hint keys={['BACKSPACE']} label={t('placement.cancel_lc')} tone="bad" />
                </div>
              </div>
            </div>

            <div className="ox-foot flex justify-end gap-2.5 px-6 py-4">
              <button type="button" onClick={() => setPlacing(null)} className="ox-btn">
                {t('common.cancel')}
              </button>
              <button type="button"
                      disabled={placeBusy || !placing.entry.model}
                      onClick={onConfirmPlace}
                      className="ox-btn-primary">
                <FaCrosshairs size={12} />
                {placeBusy ? t('mgmt.display.placing') : t('mgmt.display.place')}
              </button>
            </div>
          </div>
        </div>, document.body)}

      {/* Editor modal */}
      {editing && createPortal(
        <div className={`fixed inset-0 z-20 flex items-center justify-center animate-fade-in transition-opacity duration-150 ${
             editLayer.isTop ? '' : '!opacity-0 pointer-events-none'}`}>
          <div className="ox-panel ox-window w-[500px] flex flex-col animate-pop-in">
            <div className="ox-head flex items-center justify-between gap-3 px-6 py-4">
              <span className="text-[18px] font-bold text-ox-bright tracking-tight">
                {editing.index === -1 ? t('mgmt.display.add_title') : t('mgmt.display.edit_title')}
              </span>
              <button type="button" onClick={() => setEdit(null)} aria-label={t('common.cancel')}
                      className="ox-icon-btn"><FaXmark size={15} /></button>
            </div>

            <div className="ox-body ox-stack gap-4 px-6 py-5">
              <Field label={t('table.model')}>
                <input
                  type="text" placeholder="adder"
                  value={editing.entry.model}
                  onChange={(e) => setEdit({ index: editing.index, entry: { ...editing.entry, model: e.target.value.trim().toLowerCase() } })}
                  className="ox-input-slim !h-11 !text-[15px] font-mono font-bold"
                />
              </Field>

              <div className="grid grid-cols-2 gap-3.5">
                <CoordField label="X" value={editing.entry.coords.x}
                            onChange={(v) => setEdit({ index: editing.index, entry: { ...editing.entry, coords: { ...editing.entry.coords, x: v } } })} />
                <CoordField label="Y" value={editing.entry.coords.y}
                            onChange={(v) => setEdit({ index: editing.index, entry: { ...editing.entry, coords: { ...editing.entry.coords, y: v } } })} />
                <CoordField label="Z" value={editing.entry.coords.z}
                            onChange={(v) => setEdit({ index: editing.index, entry: { ...editing.entry, coords: { ...editing.entry.coords, z: v } } })} />
                <CoordField label={t('mgmt.display.heading')} value={editing.entry.coords.w}
                            onChange={(v) => setEdit({ index: editing.index, entry: { ...editing.entry, coords: { ...editing.entry.coords, w: v } } })} />
              </div>

              <button type="button" onClick={onUseMyPos} className="ox-btn-slim w-full">
                <FaLocationCrosshairs size={12} /> {t('mgmt.display.use_pos')}
              </button>
            </div>

            <div className="ox-foot flex justify-end gap-2.5 px-6 py-4">
              <button type="button" onClick={() => setEdit(null)} className="ox-btn">
                {t('common.cancel')}
              </button>
              <button type="button"
                      disabled={!editing.entry.model}
                      onClick={() => onSave(editing.index === -1 ? 0 : editing.index + 1, editing.entry)}
                      className="ox-btn-primary">
                {editing.index === -1 ? t('common.add') : t('common.save')}
              </button>
            </div>
          </div>
        </div>, document.body)}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="ox-label">{label}</span>
      {children}
    </div>
  );
}

/** One "KEY — what it does" pair inside the placement instructions. */
function Hint({ keys, label, tone }: { keys: string[]; label: string; tone?: 'good' | 'bad' }) {
  const tint =
    tone === 'good' ? 'text-emerald-300' :
    tone === 'bad'  ? 'text-red-300'     :
                      'text-ox-muted';
  return (
    <span className="inline-flex items-center gap-1.5">
      {keys.map((k) => (
        <span key={k} className="ox-kbd !h-[20px] !min-w-[20px] !text-[10px] !px-1.5">{k}</span>
      ))}
      <span className={tint}>{label}</span>
    </span>
  );
}

function CoordField({ label, value, onChange }:
  { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="ox-label">{label}</span>
      <input
        type="number" step="0.01"
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        className="ox-input-slim font-mono font-bold tabular-nums"
      />
    </div>
  );
}
