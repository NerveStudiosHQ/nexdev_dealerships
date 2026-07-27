import { useEffect, useState } from 'react';
import { FaGear } from 'react-icons/fa6';
import { useMgmt } from '../ManagementMenu';
import { fetchNui } from '@/utils/fetchNui';
import { t } from '@/locale';

export default function Settings() {
  const { snapshot, reloadSnapshot } = useMgmt();
  const [name, setName]       = useState('');
  const [busy, setBusy]       = useState(false);
  const [status, setStatus]   = useState<'' | 'saved' | 'failed'>('');

  useEffect(() => {
    if (!snapshot) return;
    setName(snapshot.name || '');
  }, [snapshot]);

  const onSave = async () => {
    if (!snapshot) return;
    setBusy(true); setStatus('');
    const ok = await fetchNui<boolean>('mgmt:saveSettings', {
      key: snapshot.key,
      settings: { Blip: { Name: name.trim() } },
    });
    setStatus(ok ? 'saved' : 'failed');
    if (ok) await reloadSnapshot();
    setBusy(false);
    setTimeout(() => setStatus(''), 2500);
  };

  if (!snapshot) return null;

  const dirty = name.trim() !== (snapshot.name || '').trim();

  return (
    <div className="flex flex-col gap-5 max-w-[640px]">
      <div className="ox-section-head">
        <span className="ox-section-icon"><FaGear size={13} /></span>
        {t('mgmt.tabs.settings')}
        <span className="ox-section-sub">{t('mgmt.settings.readonly')}</span>
      </div>

      {/* Read-only context (where the lot lives, who owns it) */}
      <div className="ox-card-static flex flex-col px-4 py-2">

        <Row label={t('mgmt.settings.id')} value={
          <span className="font-mono font-bold text-ox-bright">{snapshot.key}</span>
        } />

        <Row label={t('table.type')} value={
          <span className={`font-bold capitalize ${snapshot.ownership.type === 'owned' ? 'text-ox-bright' : 'text-ox-text'}`}>
            {snapshot.ownership.type === 'owned' ? t('mgmt.settings.owned') : t('mgmt.settings.self_service')}
          </span>
        } />

        {snapshot.ownership.type === 'owned' && (
          <>
            {snapshot.ownership.ownerJob && (
              <Row label={t('mgmt.settings.owner_job')} value={
                <span className="font-bold text-ox-bright capitalize">
                  {snapshot.ownership.ownerJob}
                  {snapshot.ownership.ownerGrade > 0 ? ` · ${t('mgmt.grade_plus', snapshot.ownership.ownerGrade)}` : ''}
                </span>
              } />
            )}

            {snapshot.ownership.ownerIdentifier && (
              <Row label={t('mgmt.settings.owner_player')} value={
                <span className="font-bold text-ox-bright text-right">
                  {snapshot.ownership.ownerName || snapshot.ownership.ownerIdentifier}
                  {snapshot.ownership.ownerName && (
                    <span className="block text-[11px] font-mono font-medium text-ox-subtle">
                      {snapshot.ownership.ownerIdentifier}
                    </span>
                  )}
                </span>
              } />
            )}
          </>
        )}

        <Row label={t('mgmt.settings.categories')} value={
          <span className="font-bold text-ox-bright tabular-nums">{snapshot.categories.length}</span>
        } />
      </div>

      <span className="ox-hint">{t('mgmt.settings.hint')}</span>

      {/* Editable: just the display name */}
      <div className="ox-card-static flex flex-col gap-2 px-4 py-4">
        <span className="ox-label">{t('mgmt.settings.name_label')}</span>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={64}
          placeholder={snapshot.name}
          className="ox-input-slim !h-11 !text-[15px] font-bold"
        />
        <span className="ox-hint">{t('mgmt.settings.name_hint')}</span>

        <div className="flex items-center gap-3 pt-2">
          <button type="button" disabled={busy || !dirty || !name.trim()} onClick={onSave}
                  className="ox-btn-blue">
            {busy ? t('common.saving') : t('common.save')}
          </button>
          {status === 'saved'  && <span className="text-[13.5px] font-bold text-emerald-300 animate-fade-in">{t('mgmt.save_ok')}</span>}
          {status === 'failed' && <span className="text-[13.5px] font-bold text-red-300 animate-fade-in">{t('mgmt.save_failed')}</span>}
        </div>
      </div>
    </div>
  );
}

/** Label / value pair with a hairline under every row but the last. */
function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between items-center text-[14px] gap-4 py-2.5
                    border-b border-[#2c2e33] last:border-b-0">
      <span className="text-ox-muted font-semibold shrink-0">{label}</span>
      <span className="text-right min-w-0">{value}</span>
    </div>
  );
}
