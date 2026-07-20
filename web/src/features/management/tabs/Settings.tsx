import { useEffect, useState } from 'react';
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
    <div className="flex flex-col gap-5 pt-2 max-w-[520px]">
      {/* Read-only context (where the lot lives, who owns it) */}
      <div className="ox-card p-4 flex flex-col gap-1.5">
        <span className="text-[12px] font-bold text-ox-subtle">{t('mgmt.settings.readonly')}</span>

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
          <span className="font-bold text-ox-bright">{snapshot.categories.length}</span>
        } />

        <span className="text-[11px] font-medium text-ox-subtle leading-snug pt-1">
          {t('mgmt.settings.hint')}
        </span>
      </div>

      {/* Editable: just the display name */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-bold text-ox-subtle">{t('mgmt.settings.name_label')}</span>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={64}
          placeholder={snapshot.name}
          className="bg-[#25262b] border border-[#373a40] rounded-md px-3 py-2 text-[15px] font-bold text-ox-bright outline-none focus:border-white/40"
        />
        <span className="text-[11px] font-medium text-ox-subtle leading-snug">
          {t('mgmt.settings.name_hint')}
        </span>
      </div>

      <div className="flex items-center gap-3">
        <button type="button" disabled={busy || !dirty || !name.trim()} onClick={onSave}
                className="ox-btn-blue !text-[15px]">
          {busy ? t('common.saving') : t('common.save')}
        </button>
        {status === 'saved'  && <span className="text-[14px] font-bold text-emerald-300 animate-fade-in">{t('mgmt.save_ok')}</span>}
        {status === 'failed' && <span className="text-[14px] font-bold text-red-300 animate-fade-in">{t('mgmt.save_failed')}</span>}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between items-start text-[14px] gap-3">
      <span className="text-ox-subtle font-semibold shrink-0">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  );
}
