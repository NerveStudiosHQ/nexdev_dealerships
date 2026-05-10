/**
 * SellMenu — `/sellvehicle` screen. Lists the player's owned vehicles
 * with a buyback price; pick a destination dealership and confirm.
 */
import { useEffect, useMemo, useState } from 'react';
import { useMenu } from '@/store/MenuContext';
import { fetchNui } from '@/utils/fetchNui';
import ConfirmDialog from '@/components/ConfirmDialog';

interface SellVehicle {
  plate: string;
  model: string;
  name: string;
  brand: string;
  category: string;
  price: number;
  buyback: number;
}
interface SellDealership { key: string; name: string; type: string }
interface ListResp {
  enabled: boolean;
  vehicles: SellVehicle[];
  dealerships: SellDealership[];
  buybackPercent: number;
  buybackAccount: string;
}

const fmt = (n: number) => n.toLocaleString('en-US');

export default function SellMenu() {
  const { sellOpen, sellClosing, closeSell, locales } = useMenu();
  const [data, setData] = useState<ListResp | null>(null);
  const [picked, setPicked] = useState<SellVehicle | null>(null);
  const [dealership, setDealership] = useState<string>('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const reload = async () => {
    const r = await fetchNui<ListResp>('sell:list');
    if (r) {
      setData(r);
      if (!dealership && r.dealerships.length > 0) setDealership(r.dealerships[0].key);
    }
  };

  useEffect(() => { if (sellOpen) reload(); }, [sellOpen]); // eslint-disable-line

  useEffect(() => {
    if (!sellOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeSell(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sellOpen, closeSell]);

  const subtitle = useMemo(() => {
    if (!data) return '';
    return `Buyback rate: ${data.buybackPercent}% of catalog price · paid by ${data.buybackAccount}`;
  }, [data]);

  const onSell = async () => {
    if (!picked) return;
    setBusy(true);
    const ok = await fetchNui<boolean>('sell:confirm', { dealershipKey: dealership, plate: picked.plate });
    setBusy(false);
    setConfirming(false);
    if (ok) { setPicked(null); await reload(); }
  };

  if (!sellOpen && !sellClosing) return null;

  return (
    <main className={`w-screen h-screen relative font-sans text-ox-text overflow-hidden ${sellClosing ? 'animate-fade-out' : 'animate-fade-in'}`}>
      <div className="absolute inset-0 pointer-events-none"
           style={{ background: 'radial-gradient(70% 90% at 50% 50%, rgba(11,17,26,0) 0%, rgba(0,0,0,0.86) 100%)' }} />

      <section className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[44vw] min-w-[640px] max-w-[920px] max-h-[78vh] h-[600px]">
        <div className="ox-panel h-full flex flex-col px-6 py-5 gap-4 overflow-hidden">
          <header className="flex items-center justify-between gap-3">
            <div className="flex flex-col">
              <h1 className="text-[24px] font-bold text-ox-bright leading-tight">
                {locales.sell_title || 'Sell a Vehicle'}
              </h1>
              <span className="text-[12px] text-ox-subtle font-medium">{subtitle}</span>
            </div>
            <button type="button" onClick={closeSell}
                    className="text-ox-subtle hover:text-ox-bright text-[20px] font-bold leading-none">×</button>
          </header>

          {data?.dealerships && data.dealerships.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-[12px] font-bold text-ox-subtle">Sell to</span>
              <select value={dealership} onChange={(e) => setDealership(e.target.value)}
                      className="bg-black border border-white/15 rounded-md px-3 py-1.5 text-[13px] font-semibold text-ox-bright outline-none focus:border-white/40">
                {data.dealerships.map((d) => (
                  <option key={d.key} value={d.key}>{d.name} ({d.type})</option>
                ))}
              </select>
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto pr-1 -mr-1 flex flex-col gap-2">
            {(!data || data.vehicles.length === 0) && (
              <span className="text-[14px] text-ox-subtle font-medium px-3 py-6 text-center">
                You don't have any vehicles registered with the dealership catalog.
              </span>
            )}
            {data?.vehicles.map((v) => (
              <button key={v.plate} type="button"
                      onClick={() => setPicked(v)}
                      className={`ox-card grid grid-cols-[2fr_1fr_1fr_auto] gap-2 items-center px-3 py-2.5 text-[13px] text-left transition-colors ${
                        picked?.plate === v.plate ? 'border-blue-400/60 bg-blue-500/10' : 'hover:border-white/30'
                      }`}>
                <div className="flex flex-col min-w-0">
                  <span className="font-bold text-ox-bright truncate">{v.brand && v.brand !== 'Generic' ? `${v.brand} ${v.name}` : v.name}</span>
                  <span className="text-[10px] font-mono text-ox-subtle truncate">{v.plate}</span>
                </div>
                <span className="text-[12px] font-mono text-ox-subtle truncate">{v.model}</span>
                <span className="text-[12px] text-ox-subtle truncate capitalize">{v.category}</span>
                <span className="font-mono font-bold text-ox-bright text-right whitespace-nowrap">${fmt(v.buyback)}</span>
              </button>
            ))}
          </div>

          <footer className="flex items-center justify-between gap-3 pt-1 border-t border-white/10">
            <span className="text-[12px] text-ox-subtle font-semibold">
              {picked ? `Selected: ${picked.brand && picked.brand !== 'Generic' ? `${picked.brand} ${picked.name}` : picked.name}` : 'No vehicle selected'}
            </span>
            <button type="button" disabled={!picked} onClick={() => setConfirming(true)}
                    className="px-4 py-2 rounded-md text-[13px] font-bold bg-blue-500 hover:bg-blue-400 text-white disabled:opacity-40">
              {picked ? `Sell for $${fmt(picked.buyback)}` : 'Select a vehicle'}
            </button>
          </footer>
        </div>
      </section>

      <ConfirmDialog
        open={confirming}
        destructive
        busy={busy}
        title={`Sell ${picked?.name || picked?.model || 'vehicle'}?`}
        message={`This permanently removes the vehicle from your garage. You'll receive $${fmt(picked?.buyback || 0)} (${data?.buybackAccount}). This cannot be undone.`}
        confirmLabel="Sell"
        onCancel={() => setConfirming(false)}
        onConfirm={onSell}
      />
    </main>
  );
}
