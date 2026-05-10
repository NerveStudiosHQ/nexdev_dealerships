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
      if (!picked) { setErr('Pick a player from the list.'); return; }
      identifier = picked.identifier;
      name = picked.name;
    } else {
      if (!manualId.trim()) { setErr('Identifier is required.'); return; }
      identifier = manualId.trim();
      name = manualName.trim() || identifier;
    }
    setBusy(true);
    const ok = await fetchNui<boolean>('admin:setDealershipOwner', {
      key: p.dealership.key, identifier, name,
    });
    setBusy(false);
    if (ok) await p.onSaved();
    else setErr('Save failed.');
  };

  const onClear = async () => {
    setBusy(true);
    const ok = await fetchNui<boolean>('admin:clearDealershipOwner', { key: p.dealership.key });
    setBusy(false);
    if (ok) await p.onSaved();
  };

  return (
    <Modal onClose={p.onClose} title={`Set owner — ${p.dealership.name || p.dealership.key}`} wide>
      {/* Current owner banner */}
      {p.dealership.ownerIdentifier && (
        <div className="ox-card px-3 py-2 flex items-center justify-between gap-3">
          <div className="flex flex-col min-w-0">
            <span className="text-[11px] font-bold text-ox-subtle">Current owner</span>
            <span className="text-[14px] font-bold text-ox-bright truncate">
              {p.dealership.ownerName || p.dealership.ownerIdentifier}
            </span>
            {p.dealership.ownerName && (
              <span className="text-[11px] font-mono text-ox-subtle truncate">{p.dealership.ownerIdentifier}</span>
            )}
          </div>
          <button type="button" disabled={busy} onClick={onClear}
                  className="px-3 py-1.5 rounded-md text-[12px] font-bold border border-red-400/40 text-red-200 bg-red-500/10 hover:bg-red-500/20 transition-colors">
            Clear owner
          </button>
        </div>
      )}

      {/* Tab switcher */}
      <div className="flex gap-1.5">
        {(['online', 'manual'] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)}
                  className={`flex-1 px-3 py-1.5 rounded-md text-[12px] font-bold border capitalize transition-colors ${
                    tab === t
                      ? 'bg-ox-bright text-ox-bg border-white'
                      : 'bg-transparent text-ox-text border-white/15 hover:border-white/40'
                  }`}>
            {t === 'online' ? `Online players (${p.online.length})` : 'Manual identifier'}
          </button>
        ))}
      </div>

      {tab === 'online' && (
        <Field label="Search by name / identifier">
          <Text value={q} onChange={setQ} placeholder="…" />
          <div className="mt-2 flex flex-col gap-1 max-h-[260px] overflow-y-auto pr-1 -mr-1">
            {filtered.length === 0 && (
              <span className="text-[12px] text-ox-subtle px-2 py-2">No players match.</span>
            )}
            {filtered.map((o) => (
              <button key={o.identifier + o.source} type="button"
                      onClick={() => setPicked(o)}
                      className={`text-left px-3 py-2 rounded-md border text-[13px] transition-colors ${
                        picked?.identifier === o.identifier
                          ? 'bg-blue-500/15 border-blue-400/60'
                          : 'bg-transparent border-white/10 hover:border-white/30'
                      }`}>
                <div className="flex justify-between items-start gap-2">
                  <div className="flex flex-col min-w-0">
                    <span className="font-bold text-ox-bright truncate">{o.name}</span>
                    <span className="text-[11px] font-mono text-ox-subtle truncate">{o.identifier}</span>
                  </div>
                  <span className="text-[10px] font-mono text-ox-subtle whitespace-nowrap">id {o.source}</span>
                </div>
              </button>
            ))}
          </div>
        </Field>
      )}

      {tab === 'manual' && (
        <>
          <Field label="Identifier (citizenid / steam / license)" hint="The exact identifier returned by ServerBridge.GetIdentifier for this player.">
            <Text value={manualId} onChange={setManualId} placeholder="ABC12345 or steam:xxxxx" mono />
          </Field>
          <Field label="Display name" hint="Optional. Used as the friendly label in the dealerships list.">
            <Text value={manualName} onChange={setManualName} placeholder="John Doe" />
          </Field>
        </>
      )}

      {err && <span className="text-[12px] font-bold text-red-300">{err}</span>}

      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={p.onClose}
                className="px-3 py-2 rounded-md text-[13px] font-bold text-ox-text border border-white/15 hover:border-white/40 transition-colors">
          Cancel
        </button>
        <button type="button" disabled={busy} onClick={onSet}
                className="px-4 py-2 rounded-md text-[13px] font-bold bg-blue-500 hover:bg-blue-400 text-white transition-colors">
          {busy ? 'Saving…' : 'Set owner'}
        </button>
      </div>
    </Modal>
  );
}
