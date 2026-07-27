/**
 * SetOwnerModal — assign a specific player as the owner of a dealership.
 *
 * Two paths to set the owner:
 *   1. Pick from currently online players (cross-framework via the server's
 *      online list).
 *   2. Manually type a citizenid / identifier + display name (for offline
 *      assignments).
 */
import { useMemo, useState } from 'react';
import { fetchNui } from '@/utils/fetchNui';
import { Modal, Field, Text } from './AddVehicleModal';
import { t } from '@/locale';
import type { AdminDealershipRow, AdminOnlinePlayer } from '@/types';

interface Props {
  dealership: AdminDealershipRow;
  online: AdminOnlinePlayer[];
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

export default function SetOwnerModal(p: Props) {
  const [tab, setTab] = useState<'online' | 'manual'>('online');
  const [q, setQ]     = useState('');
  const [picked, setPicked] = useState<AdminOnlinePlayer | null>(null);
  const [manualId, setManualId]     = useState('');
  const [manualName, setManualName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr]   = useState('');

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return p.online;
    return p.online.filter((o) =>
      (o.name || '').toLowerCase().includes(term)
      || o.identifier.toLowerCase().includes(term)
      || String(o.source).includes(term),
    );
  }, [p.online, q]);

  const onSet = async () => {
    setErr('');
    let identifier = '', name = '';
    if (tab === 'online') {
      if (!picked) { setErr(t('picker.pick_error')); return; }
      identifier = picked.identifier;
      name = picked.name;
    } else {
      if (!manualId.trim()) { setErr(t('picker.identifier_required')); return; }
      identifier = manualId.trim();
      name = manualName.trim() || identifier;
    }
    setBusy(true);
    const ok = await fetchNui<boolean>('admin:setDealershipOwner', {
      key: p.dealership.key, identifier, name,
    });
    setBusy(false);
    if (ok) await p.onSaved();
    else setErr(t('mgmt.save_failed'));
  };

  const onClear = async () => {
    setBusy(true);
    const ok = await fetchNui<boolean>('admin:clearDealershipOwner', { key: p.dealership.key });
    setBusy(false);
    if (ok) await p.onSaved();
  };

  return (
    <Modal onClose={p.onClose} title={t('admin.owner_title', p.dealership.name || p.dealership.key)} subtitle={t('admin.owner_subtitle')} wide>
      {/* Current owner banner */}
      {p.dealership.ownerIdentifier && (
        <div className="ox-card-static px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex flex-col min-w-0 gap-0.5">
            <span className="ox-label">{t('admin.current_owner')}</span>
            <span className="text-[16px] font-bold text-ox-bright truncate">
              {p.dealership.ownerName || p.dealership.ownerIdentifier}
            </span>
            {p.dealership.ownerName && (
              <span className="text-[12px] font-mono text-ox-dim truncate">{p.dealership.ownerIdentifier}</span>
            )}
          </div>
          <button type="button" disabled={busy} onClick={onClear}
                  className="ox-btn-danger !h-9 !px-3 !text-[13px]">
            {t('admin.clear_owner')}
          </button>
        </div>
      )}

      {/* Tab switcher */}
      <div className="ox-seg w-full">
        {(['online', 'manual'] as const).map((t2) => (
          <button key={t2} type="button" onClick={() => setTab(t2)}
                  className={`ox-seg-btn flex-1 ${tab === t2 ? 'is-active' : ''}`}>
            {t2 === 'online' ? t('picker.online_tab', p.online.length) : t('picker.manual_tab')}
          </button>
        ))}
      </div>

      {tab === 'online' && (
        <Field label={t('picker.search_label')}>
          <Text value={q} onChange={setQ} placeholder="…" />
          <div className="ox-well ox-stack mt-2 gap-1 max-h-[280px] overflow-y-auto p-1.5">
            {filtered.length === 0 && (
              <span className="text-[13px] text-ox-dim px-2.5 py-3 text-center">{t('picker.no_match')}</span>
            )}
            {filtered.map((o) => (
              <button key={o.identifier + o.source} type="button"
                      onClick={() => setPicked(o)}
                      className={`ox-row grid grid-cols-[1fr_auto] w-full text-left !py-2 ${
                        picked?.identifier === o.identifier ? 'is-active' : ''
                      }`}>
                <div className="flex flex-col min-w-0">
                  <span className="font-bold text-ox-bright truncate">{o.name}</span>
                  <span className="text-[11.5px] font-mono text-ox-dim truncate">{o.identifier}</span>
                </div>
                <span className="text-[11px] font-mono font-bold text-ox-dim whitespace-nowrap self-center">
                  {t('common.id_label', o.source)}
                </span>
              </button>
            ))}
          </div>
        </Field>
      )}

      {tab === 'manual' && (
        <>
          <Field label={t('picker.identifier_label')} hint={t('admin.owner_identifier_hint')}>
            <Text value={manualId} onChange={setManualId} placeholder={t('picker.identifier_ph')} mono />
          </Field>
          <Field label={t('admin.owner_name_label')} hint={t('admin.owner_name_hint')}>
            <Text value={manualName} onChange={setManualName} placeholder={t('common.name_ph')} />
          </Field>
        </>
      )}

      {err && <div className="ox-note-danger animate-fade-in font-bold">{err}</div>}

      <div className="flex justify-end gap-2.5 pt-1">
        <button type="button" onClick={p.onClose} className="ox-btn">
          {t('common.cancel')}
        </button>
        <button type="button" disabled={busy} onClick={onSet} className="ox-btn-blue">
          {busy ? t('common.saving') : t('admin.set_owner')}
        </button>
      </div>
    </Modal>
  );
}
