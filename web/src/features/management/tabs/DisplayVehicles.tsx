import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useMgmt } from '../ManagementMenu';
import { fetchNui } from '@/utils/fetchNui';
import { overlayFade, dialogPop } from '@/utils/motion';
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
  useModalLayer(!!placing);
  useEscapeClose(!!editing, () => setEdit(null));
  useModalLayer(!!editing);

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

  return (
    <div className="flex flex-col gap-4 pt-2">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-bold text-ox-subtle">
          {t('mgmt.display.count_line', items.length)}
        </span>
        <div className="flex gap-1.5">
          <button type="button"
                  onClick={() => setPlacing({ mode: 'new', index: -1, entry: { model: '', coords: { x: 0, y: 0, z: 0, w: 0 } } })}
                  className="ox-btn-primary !px-3 !py-1.5 !text-[12px]">
            {t('mgmt.display.place_world')}
          </button>
          <button type="button"
                  onClick={() => setEdit({ index: -1, entry: { model: '', coords: { x: 0, y: 0, z: 0, w: 0 } } })}
                  className="ox-btn !px-3 !py-1.5 !text-[12px]">
            {t('mgmt.display.add_manual')}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        {items.map((e, i) => (
          <div key={i} className="ox-card grid grid-cols-[1fr_2fr_auto_auto_auto] gap-3 items-center px-3 py-2.5 text-[13px]">
            <div className="flex flex-col min-w-0">
              <span className="font-mono font-bold text-ox-bright truncate">{e.model}</span>
              {e.colour && <span className="text-[10px] text-ox-subtle">{t('mgmt.display.paint', e.colour[0], e.colour[1])}</span>}
              {e.rgb && <span className="text-[10px] text-ox-subtle">{t('mgmt.display.rgb', e.rgb.join(', '))}</span>}
            </div>
            <span className="font-mono text-[11px] text-ox-text">
              {fmtCoord(e.coords.x)}, {fmtCoord(e.coords.y)}, {fmtCoord(e.coords.z)} h={fmtCoord(e.coords.w)}
            </span>
            <button type="button"
                    onClick={() => setPlacing({ mode: 'reposition', index: i, entry: e })}
                    className="ox-btn-primary !px-2.5 !py-1 !text-[11px]">
              {t('mgmt.display.reposition')}
            </button>
            <button type="button" onClick={() => setEdit({ index: i, entry: e })}
                    className="ox-btn !px-2.5 !py-1 !text-[11px]">{t('common.edit')}</button>
            <button type="button" onClick={() => onRemove(i)}
                    className="px-2.5 py-1 rounded-[8px] text-[11px] font-bold border border-red-400/40 text-red-200 bg-red-500/10 hover:bg-red-500/20 transition-colors">
              {t('common.remove')}
            </button>
          </div>
        ))}
        {items.length === 0 && (
          <span className="text-[13px] text-ox-subtle font-medium">{t('mgmt.display.empty')}</span>
        )}
      </div>

      {/* Place-in-world prompt. The Lua side hides the menu the moment we
          click Place; it reappears once the player confirms or cancels. */}
      {createPortal(<AnimatePresence>
      {placing && (
        <motion.div key="dv-place" className="fixed inset-0 z-20 flex items-center justify-center"
             style={{ background: 'rgba(0,0,0,0.6)' }} {...overlayFade}>
          <motion.div className="ox-panel p-5 w-[440px] flex flex-col gap-4" {...dialogPop}>
            <div className="flex items-center justify-between">
              <span className="text-[16px] font-bold text-ox-bright">
                {placing.mode === 'reposition' ? t('mgmt.display.reposition_title') : t('mgmt.display.place_title')}
              </span>
              <button type="button" onClick={() => setPlacing(null)}
                      className="text-[12px] font-bold text-ox-subtle hover:text-ox-bright">{t('common.cancel')}</button>
            </div>

            <Field label={t('table.model')}>
              <input
                type="text" placeholder="adder" autoFocus
                disabled={placing.mode === 'reposition'}
                value={placing.entry.model}
                onChange={(e) => setPlacing({ ...placing, entry: { ...placing.entry, model: e.target.value.trim().toLowerCase() } })}
                className="w-full bg-[#25262b] border border-[#373a40] rounded-md px-3 py-2 text-[14px] font-mono font-bold text-ox-bright outline-none focus:border-white/40 disabled:opacity-60"
              />
            </Field>

            <span className="text-[11px] text-ox-subtle leading-relaxed">
              {t('mgmt.display.place_hint', placing.entry.model || t('common.vehicle_lc'))}
              <br />
              <span className="text-ox-text font-bold">{t('placement.walk')}</span> {t('placement.to_position')} ·
              <span className="text-ox-text font-bold"> Q/E</span> {t('placement.rotate_lc')} ·
              <span className="text-ox-text font-bold"> ←/→</span> {t('placement.fine_lc')} ·
              <span className="text-ox-text font-bold"> ↑/↓</span> {t('placement.height_lc')} ·
              <span className="text-ox-text font-bold text-emerald-300"> ENTER</span> {t('placement.confirm_lc')} ·
              <span className="text-ox-text font-bold text-red-300"> BACKSPACE</span> {t('placement.cancel_lc')}
            </span>

            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setPlacing(null)}
                      className="ox-btn !px-3 !py-2 !text-[13px]">{t('common.cancel')}</button>
              <button type="button"
                      disabled={placeBusy || !placing.entry.model}
                      onClick={onConfirmPlace}
                      className="ox-btn-primary !px-4 !py-2 !text-[13px]">
                {placeBusy ? t('mgmt.display.placing') : t('mgmt.display.place')}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>, document.body)}

      {/* Editor modal */}
      {createPortal(<AnimatePresence>
      {editing && (
        <motion.div key="dv-edit" className="fixed inset-0 z-20 flex items-center justify-center"
             style={{ background: 'rgba(0,0,0,0.6)' }} {...overlayFade}>
          <motion.div className="ox-panel p-5 w-[440px] flex flex-col gap-4" {...dialogPop}>
            <div className="flex items-center justify-between">
              <span className="text-[16px] font-bold text-ox-bright">
                {editing.index === -1 ? t('mgmt.display.add_title') : t('mgmt.display.edit_title')}
              </span>
              <button type="button" onClick={() => setEdit(null)}
                      className="text-[12px] font-bold text-ox-subtle hover:text-ox-bright">{t('common.cancel')}</button>
            </div>

            <Field label={t('table.model')}>
              <input
                type="text" placeholder="adder"
                value={editing.entry.model}
                onChange={(e) => setEdit({ index: editing.index, entry: { ...editing.entry, model: e.target.value.trim().toLowerCase() } })}
                className="w-full bg-[#25262b] border border-[#373a40] rounded-md px-3 py-2 text-[14px] font-mono font-bold text-ox-bright outline-none focus:border-white/40"
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <CoordField label="X" value={editing.entry.coords.x}
                          onChange={(v) => setEdit({ index: editing.index, entry: { ...editing.entry, coords: { ...editing.entry.coords, x: v } } })} />
              <CoordField label="Y" value={editing.entry.coords.y}
                          onChange={(v) => setEdit({ index: editing.index, entry: { ...editing.entry, coords: { ...editing.entry.coords, y: v } } })} />
              <CoordField label="Z" value={editing.entry.coords.z}
                          onChange={(v) => setEdit({ index: editing.index, entry: { ...editing.entry, coords: { ...editing.entry.coords, z: v } } })} />
              <CoordField label={t('mgmt.display.heading')} value={editing.entry.coords.w}
                          onChange={(v) => setEdit({ index: editing.index, entry: { ...editing.entry, coords: { ...editing.entry.coords, w: v } } })} />
            </div>

            <button type="button" onClick={onUseMyPos}
                    className="ox-btn !text-[12px] !py-2">
              {t('mgmt.display.use_pos')}
            </button>

            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setEdit(null)}
                      className="ox-btn !px-3 !py-2 !text-[13px]">{t('common.cancel')}</button>
              <button type="button"
                      disabled={!editing.entry.model}
                      onClick={() => onSave(editing.index === -1 ? 0 : editing.index + 1, editing.entry)}
                      className="ox-btn-primary !px-4 !py-2 !text-[13px]">
                {editing.index === -1 ? t('common.add') : t('common.save')}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>, document.body)}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-bold text-ox-subtle">{label}</span>
      {children}
    </div>
  );
}

function CoordField({ label, value, onChange }:
  { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] font-bold text-ox-subtle">{label}</span>
      <input
        type="number" step="0.01"
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        className="bg-[#25262b] border border-[#373a40] rounded-md px-2 py-1.5 text-[13px] font-mono font-bold text-ox-bright tabular-nums outline-none focus:border-white/40"
      />
    </div>
  );
}
