/**
 * SellMenu — `/sellvehicle` screen. Lists the player's owned vehicles
 * with a buyback price; pick a destination dealership and confirm.
 */
import { useEffect, useMemo, useState } from 'react';
import { useMenu } from '@/store/MenuContext';
import { useEscapeClose } from '@/utils/escape';
import { useModalDepth } from '@/utils/layers';
import { fetchNui } from '@/utils/fetchNui';
import ConfirmDialog from '@/components/ConfirmDialog';
import Select from '@/components/Select';
import { t } from '@/locale';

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
  const { sellOpen, sellClosing, closeSell } = useMenu();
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

  // Esc unwinds one layer at a time via the global stack.
  useEscapeClose(sellOpen, closeSell);
  const modalDepth = useModalDepth();

  const subtitle = useMemo(() => {
    if (!data) return '';
    return t('sell.subtitle', data.buybackPercent, data.buybackAccount);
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
    <main className={`w-full h-full relative font-sans text-ox-text overflow-hidden ${sellClosing ? 'animate-fade-out' : 'animate-fade-in'}`}>

      <section className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[845px] h-[600px] transition-opacity duration-200 ${modalDepth > 0 ? 'opacity-0 pointer-events-none' : ''}`}>
        <div className="ox-panel h-full flex flex-col px-6 py-5 gap-4 overflow-hidden">
          <header className="flex items-center justify-between gap-3">
            <div className="flex flex-col">
              <h1 className="text-[24px] font-bold text-ox-bright leading-tight">
                {t('sell.title')}
              </h1>
              <span className="text-[13px] text-ox-subtle font-medium">{subtitle}</span>
            </div>
            <button type="button" onClick={closeSell}
                    className="text-ox-subtle hover:text-ox-bright text-[22px] font-bold leading-none">×</button>
          </header>

          {data?.dealerships && data.dealerships.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-bold text-ox-subtle">{t('sell.sell_to')}</span>
              <Select
                size="sm"
                value={dealership}
                onChange={setDealership}
                aria-label={t('sell.sell_to')}
                options={data.dealerships.map((d) => ({
                  value: d.key,
                  label: `${d.name} (${d.type === 'owned' ? t('mgmt.settings.owned') : t('mgmt.settings.self_service')})`,
                }))}
              />
            </div>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto pr-1 -mr-1 flex flex-col gap-2">
            {(!data || data.vehicles.length === 0) && (
              <span className="text-[15px] text-ox-subtle font-medium px-3 py-6 text-center">
                {t('sell.empty')}
              </span>
            )}
            {data?.vehicles.map((v) => (
              <button key={v.plate} type="button"
                      onClick={() => setPicked(v)}
                      className={`ox-card grid grid-cols-[2fr_1fr_1fr_auto] gap-2 items-center px-3 py-2.5 text-[14px] text-left transition-colors ${
                        picked?.plate === v.plate ? 'border-white/55 bg-[#2c2e33]' : 'hover:border-[#5c5f66]'
                      }`}>
                <div className="flex flex-col min-w-0">
                  <span className="font-bold text-ox-bright truncate">{v.brand && v.brand !== 'Generic' ? `${v.brand} ${v.name}` : v.name}</span>
                  <span className="text-[11px] font-mono text-ox-subtle truncate">{v.plate}</span>
                </div>
                <span className="text-[13px] font-mono text-ox-subtle truncate">{v.model}</span>
                <span className="text-[13px] text-ox-subtle truncate capitalize">{v.category}</span>
                <span className="font-mono font-bold text-ox-bright text-right whitespace-nowrap">${fmt(v.buyback)}</span>
              </button>
            ))}
          </div>

          <footer className="flex items-center justify-between gap-3 pt-1 border-t border-[#2c2e33]">
            <span className="text-[13px] text-ox-subtle font-semibold">
              {picked ? t('sell.selected', picked.brand && picked.brand !== 'Generic' ? `${picked.brand} ${picked.name}` : picked.name) : t('sell.none_selected')}
            </span>
            <button type="button" disabled={!picked} onClick={() => setConfirming(true)}
                    className="ox-btn-blue">
              {picked ? t('sell.sell_for', fmt(picked.buyback)) : t('sell.select_vehicle')}
            </button>
          </footer>
        </div>
      </section>

      <ConfirmDialog
        open={confirming}
        destructive
        busy={busy}
        title={t('sell.confirm_title', picked?.name || picked?.model || t('common.vehicle_lc'))}
        message={t('sell.confirm_msg', fmt(picked?.buyback || 0), data?.buybackAccount || '')}
        confirmLabel={t('sell.sell')}
        onCancel={() => setConfirming(false)}
        onConfirm={onSell}
      />
    </main>
  );
}
