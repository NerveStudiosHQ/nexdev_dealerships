/**
 * SellMenu — `/sellvehicle` screen. Lists the player's owned vehicles
 * with a buyback price; pick a destination dealership and confirm.
 */
import { useEffect, useMemo, useState } from 'react';
import { FaCar, FaTag, FaXmark } from 'react-icons/fa6';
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

  // !important: a sibling `animate-*` class fills its final opacity, which
  // would otherwise out-rank a plain `opacity-0` and leave the panel visible.
  const hidden = modalDepth > 0 ? '!opacity-0 pointer-events-none' : '';
  const COLS = 'grid-cols-[2.2fr_1fr_1fr_150px]';

  return (
    <main className={`w-full h-full relative font-sans text-ox-text overflow-hidden ${sellClosing ? 'animate-fade-out' : 'animate-fade-in'}`}>
      <section className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[1020px] h-[720px] transition-opacity duration-200 ${hidden}`}>
        <div className="ox-panel ox-window h-full flex flex-col">
          <header className="ox-head shrink-0 flex items-start justify-between gap-5 px-7 py-5">
            <div className="flex items-start gap-4 min-w-0 flex-1">
              <span className="w-12 h-12 rounded-[10px] flex items-center justify-center shrink-0
                               bg-[#25262b] border border-[#373a40] text-ox-bright">
                <FaTag size={18} />
              </span>
              <div className="ox-titles">
                <h1 className="ox-title !text-[25px]">{t('sell.title')}</h1>
                <span className="ox-subtitle">{subtitle}</span>
              </div>
            </div>
            <button type="button" onClick={closeSell} aria-label={t('common.close')}
                    className="ox-icon-btn ox-icon-btn-lg ox-icon-btn-danger shrink-0">
              <FaXmark size={16} />
            </button>
          </header>

          <div className="ox-body ox-stack flex-1 min-h-0 gap-3.5 px-7 py-5 overflow-hidden">
            {data?.dealerships && data.dealerships.length > 0 && (
              <div className="ox-well flex items-center gap-3 px-3 py-3">
                <span className="ox-label">{t('sell.sell_to')}</span>
                <Select
                  size="md"
                  value={dealership}
                  onChange={setDealership}
                  aria-label={t('sell.sell_to')}
                  options={data.dealerships.map((d) => ({
                    value: d.key,
                    label: `${d.name} (${d.type === 'owned' ? t('mgmt.settings.owned') : t('mgmt.settings.self_service')})`,
                  }))}
                />
                <span className="ox-divider-v my-1" />
                <span className="text-[13px] font-mono font-bold text-ox-text tabular-nums whitespace-nowrap">
                  {data.vehicles.length} {data.vehicles.length === 1 ? t('common.vehicle_one') : t('common.vehicle_many')}
                </span>
              </div>
            )}

            <div className={`ox-table-head grid ${COLS} gap-3`}>
              <span>{t('table.vehicle')}</span>
              <span>{t('table.model')}</span>
              <span>{t('table.category')}</span>
              <span className="text-right">{t('table.price')}</span>
            </div>

            <div className="ox-stack flex-1 min-h-0 overflow-y-auto pr-1 -mr-1 gap-1.5">
              {(!data || data.vehicles.length === 0) && (
                <div className="ox-empty">
                  <span className="ox-empty-icon"><FaCar size={18} /></span>
                  <span className="ox-empty-title">{t('sell.empty')}</span>
                </div>
              )}
              {data?.vehicles.map((v) => (
                <button key={v.plate} type="button"
                        onClick={() => setPicked(v)}
                        className={`ox-row grid ${COLS} text-left ${
                          picked?.plate === v.plate ? 'is-active' : ''
                        }`}>
                  <div className="flex flex-col min-w-0">
                    <span className="font-bold text-ox-bright truncate">{v.brand && v.brand !== 'Generic' ? `${v.brand} ${v.name}` : v.name}</span>
                    <span className="text-[11.5px] font-mono text-ox-dim truncate">{v.plate}</span>
                  </div>
                  <span className="text-[13px] font-mono text-ox-muted truncate">{v.model}</span>
                  <span className="text-[13px] text-ox-muted truncate capitalize">{v.category}</span>
                  <span className="font-mono font-bold text-ox-bright text-right whitespace-nowrap tabular-nums">${fmt(v.buyback)}</span>
                </button>
              ))}
            </div>
          </div>

          <footer className="ox-foot shrink-0 flex items-center justify-between gap-4 px-7 py-4">
            <span className="text-[13.5px] text-ox-muted font-semibold truncate">
              {picked ? t('sell.selected', picked.brand && picked.brand !== 'Generic' ? `${picked.brand} ${picked.name}` : picked.name) : t('sell.none_selected')}
            </span>
            <button type="button" disabled={!picked} onClick={() => setConfirming(true)}
                    className="ox-btn-blue !text-[15px]">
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
