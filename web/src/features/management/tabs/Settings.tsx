import { useEffect, useState } from 'react';
import { useMgmt } from '../ManagementMenu';
import { fetchNui } from '@/utils/fetchNui';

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
        <span className="text-[11px] font-bold text-ox-subtle">Read-only</span>

        <Row label="Dealership ID" value={
          <span className="font-mono font-bold text-ox-bright">{snapshot.key}</span>
        } />

        <Row label="Type" value={
          <span className={`font-bold capitalize ${snapshot.ownership.type === 'owned' ? 'text-ox-bright' : 'text-ox-text'}`}>
            {snapshot.ownership.type === 'owned' ? 'Owned' : 'Self-service'}
          </span>
        } />

        {snapshot.ownership.type === 'owned' && (
          <>
            {snapshot.ownership.ownerJob ? (
              <Row label="Owner job" value={
                <span className="font-bold text-ox-bright capitalize">
                  {snapshot.ownership.ownerJob}
                  {snapshot.ownership.ownerGrade > 0 ? ` · grade ${snapshot.ownership.ownerGrade}+` : ''}
                </span>
              } />
            ) : (
              <Row label="Owner job" value={
                <span className="font-medium text-ox-subtle/60 italic">(none — set in shared/locations.lua)</span>
              } />
            )}

            {snapshot.ownership.ownerIdentifier ? (
              <Row label="Owner player" value={
                <span className="font-bold text-ox-bright text-right">
                  {snapshot.ownership.ownerName || snapshot.ownership.ownerIdentifier}
                  {snapshot.ownership.ownerName && (
                    <span className="block text-[10px] font-mono font-medium text-ox-subtle">
                      {snapshot.ownership.ownerIdentifier}
                    </span>
                  )}
                </span>
              } />
            ) : (
              <Row label="Owner player" value={
                <span className="font-medium text-ox-subtle/60 italic">(none — assign via /dealershipadmin)</span>
              } />
            )}
          </>
        )}

        <Row label="Categories" value={
          <span className="font-bold text-ox-bright">{snapshot.categories.length}</span>
        } />

        <span className="text-[10px] font-medium text-ox-subtle leading-snug pt-1">
          Job, grade, society, categories, and required item are configured in
          shared/locations.lua. Owner player is assigned through the admin
          panel's Set Owner button. Manage the catalog via the Vehicles tab
          and showroom spawns via the Display Vehicles tab.
        </span>
      </div>

      {/* Editable: just the display name */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[12px] font-bold text-ox-subtle">Dealership name</span>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={64}
          placeholder={snapshot.name}
          className="bg-black border border-white/15 rounded-md px-3 py-2 text-[14px] font-bold text-ox-bright outline-none focus:border-white/40"
        />
        <span className="text-[10px] font-medium text-ox-subtle leading-snug">
          Shown on the map blip, the buy menu header, and across the admin
          panel. Saved to the dealership's database row, so it survives a
          resource restart without editing the config file.
        </span>
      </div>

      <div className="flex items-center gap-3">
        <button type="button" disabled={busy || !dirty || !name.trim()} onClick={onSave}
                className="px-5 py-2.5 rounded-md text-[14px] font-bold bg-blue-500 hover:bg-blue-400 text-white transition-colors disabled:opacity-40">
          {busy ? 'Saving…' : 'Save'}
        </button>
        {status === 'saved'  && <span className="text-[13px] font-bold text-emerald-300">Saved.</span>}
        {status === 'failed' && <span className="text-[13px] font-bold text-red-300">Save failed.</span>}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between items-start text-[13px] gap-3">
      <span className="text-ox-subtle font-semibold shrink-0">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  );
}
