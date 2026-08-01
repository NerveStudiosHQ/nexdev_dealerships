/**
 * nexdev_dealerships - root view
 *
 * Wires the NUI contract identical to the original Vue UI:
 *   inbound  : setLocales, openMenu, open
 *   outbound : loaded, closeMenu, selectVehicle, setColor, purchaseVehicle, testDrive
 */
import { useEffect, useMemo } from 'react';
import { useMenu } from '@/store/MenuContext';
import { useNuiEvent } from '@/hooks/useNuiEvent';
import { fetchNui } from '@/utils/fetchNui';
import { domainFor } from '@/utils/vehicleType';
import { applyAccent } from '@/utils/theme';
import { useEscapeClose } from '@/utils/escape';
import { useModalDepth } from '@/utils/layers';
import { t } from '@/locale';
import type { BuildInfo, Locales, Vehicle } from '@/types';
import type { DealershipInfo } from '@/store/MenuContext';

import HeaderText from '@/components/HeaderText';
import SearchInput from '@/components/SearchInput';
import CategoryList from '@/components/CategoryList';
import VehicleList from '@/components/VehicleList';
import VehicleDataList from '@/components/VehicleDataList';
import ButtonsList from '@/components/ButtonsList';
import SectionTitle from '@/components/SectionTitle';
import VehicleSummary from '@/components/VehicleSummary';
import ColorsList from '@/components/ColorsList';
import FinanceMenu from '@/features/finance/FinanceMenu';
import ManagementMenu from '@/features/management/ManagementMenu';
import AdminPanel from '@/features/admin/AdminPanel';
import SellMenu from '@/features/sell/SellMenu';
import PlacementHUD from '@/components/PlacementHUD';
import type { MgmtBootPayload } from '@/types';

// Default subtitle pulled from the dominant vehicle domain so a marina says
// "Take a boat for a spin" rather than the generic car copy.
const subtitleFor = (domain: string) =>
  t(domain === 'generic' ? 'header.subtitle' : `header.subtitle_${domain}`);

export default function App() {
  const menu = useMenu();
  const {
    open, closing,
    financeOpen, financeClosing,
    managementOpen, managementClosing,
    adminOpen, adminClosing,
    sellOpen, sellClosing,
    placementMode, setPlacementMode,
    toggleMenu, vehicles, activeCategory, searchTerm,
    openFinance, closeFinance, openManagement, closeManagement, openAdmin, closeAdmin,
    openSell, closeSell,
  } = menu;

  const dominantDomain = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const v of vehicles) {
      const d = domainFor(v.category);
      counts[d] = (counts[d] || 0) + 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'generic';
  }, [vehicles]);

  // Footer counter — how many models the current filter actually shows.
  const shown = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return vehicles.filter(
      (v) => v.category === activeCategory && (!term || (v.name || '').toLowerCase().includes(term)),
    ).length;
  }, [vehicles, activeCategory, searchTerm]);

  useNuiEvent<{ locales: Locales }>('setLocales', ({ locales: l }) => {
    menu.setLocales(l || {});
  });

  // Server-configured accent (Config.Theme.AccentColor). Drives every white
  // element in the UI via the --nexdev-accent-rgb CSS variable. Sent once when the
  // UI mounts; the variable is global so it applies to every menu/dialog.
  useNuiEvent<{ accent?: string }>('setTheme', ({ accent }) => {
    applyAccent(accent);
  });

  useNuiEvent<{ vehicles: Vehicle[] | Record<string, Vehicle>; dealership?: DealershipInfo; buildInfo?: BuildInfo }>(
    'openMenu',
    ({ vehicles, dealership, buildInfo }) => {
      menu.setDealership(dealership || null);
      menu.setBuildInfo(buildInfo || null);
      menu.toggleMenu(true);
      menu.setVehicles(vehicles);
    }
  );

  useNuiEvent('open', () => {
    menu.toggleMenu(true);
  });

  useNuiEvent('openFinanceMenu', () => {
    openFinance();
  });

  useNuiEvent<{ payload?: MgmtBootPayload }>('openManagement', ({ payload }) => {
    openManagement(payload || { keys: [], tabs: {} });
  });

  useNuiEvent('openAdmin', () => {
    openAdmin();
  });

  useNuiEvent('openSellMenu', () => {
    openSell();
  });

  useNuiEvent<{ enabled: boolean }>('placementMode', ({ enabled }) => {
    setPlacementMode(!!enabled);
  });

  useEffect(() => { fetchNui('loaded'); }, []);

  // Esc for the main dealership view. Every other menu and dialog registers
  // its own handler on the shared escape stack, so Esc always unwinds the
  // topmost layer first — one layer per press, never everything at once.
  const dealershipEscActive =
    open && !placementMode && !adminOpen && !sellOpen && !managementOpen && !financeOpen;
  useEscapeClose(dealershipEscActive, () => toggleMenu(false));

  // Only the topmost layer stays visible: while a dialog is open the panels
  // behind it step aside completely and return when it closes.
  const modalDepth = useModalDepth();
  // !important: a sibling `animate-*` class fills its final opacity, which
  // would otherwise out-rank a plain `opacity-0` and leave the panel visible.
  const hidden = modalDepth > 0 ? '!opacity-0 pointer-events-none' : '';

  // While the player is placing a display vehicle in-world, swap to the
  // placement HUD overlay (crosshair + bottom keybind dock). Every other
  // menu is hidden. NUI focus is released by the Lua side, so the HUD is
  // pointer-events:none and keypresses go to the game.
  if (placementMode) return <PlacementHUD />;

  // Routing precedence: admin > management > sell > finance > dealership.
  if (adminOpen      || adminClosing)      return <AdminPanel />;
  if (managementOpen || managementClosing) return <ManagementMenu />;
  if (sellOpen       || sellClosing)       return <SellMenu />;
  if (financeOpen    || financeClosing)    return <FinanceMenu />;
  if (!open && !closing) return null;

  return (
    <main className={`w-full h-full relative font-sans text-ox-text overflow-hidden ${closing ? 'animate-fade-out' : 'animate-fade-in'}`}>
      {/* ══ LEFT — catalogue ═══════════════════════════════════════════ */}
      <section className={`absolute left-[44px] top-[48px] bottom-[48px] w-[560px] transition-opacity duration-200 ${hidden}`}>
        <div className="ox-panel ox-window h-full flex flex-col">
          {/* Masthead */}
          <div className="ox-head shrink-0 px-6 py-5">
            <HeaderText
              title={menu.dealership?.name || t('header.title')}
              subtitle={subtitleFor(dominantDomain)}
            />
          </div>

          {/* Filter strip — search + categories on their own layer so the two
              controls read as one toolbar rather than floating in the list. */}
          <div className="shrink-0 px-6 py-4 flex flex-col gap-3.5 border-b border-[#2c2e33] bg-[#1a1b1e]">
            <SearchInput placeholder={t('header.search')} />
            <CategoryList />
          </div>

          {/* Scrolling catalogue */}
          <div className="ox-body flex-1 min-h-0 px-5 py-4">
            <VehicleList />
          </div>

          {/* Status bar */}
          <div className="ox-foot shrink-0 px-6 py-3 flex items-center justify-between gap-3">
            <span className="text-[12px] font-mono font-semibold text-ox-dim tabular-nums">
              {shown} {shown === 1 ? t('header.model_one') : t('header.model_many')}
              <span className="text-[#3a3d43]"> / </span>
              {vehicles.length}
            </span>
            <button
              type="button"
              onClick={() => toggleMenu(false)}
              className="inline-flex items-center gap-2 text-[13px] font-semibold text-ox-dim hover:text-ox-bright transition-colors"
            >
              <span className="ox-kbd !h-[22px] !min-w-[36px] !text-[11px]">Esc</span>
              {t('common.close')}
            </button>
          </div>
        </div>
      </section>

      {/* ══ RIGHT — selection, spec sheet, paint & checkout ════════════ */}
      <section className={`absolute right-[44px] top-[48px] bottom-[48px] w-[560px] transition-opacity duration-200 ${hidden}`}>
        <div className="ox-panel ox-window h-full flex flex-col">
          {/* Identity of the selected vehicle */}
          <div className="ox-head shrink-0 px-6 py-5">
            <VehicleSummary />
          </div>

          {/* Spec sheet + paint booth */}
          <div className="ox-body ox-stack flex-1 min-h-0 overflow-y-auto px-6 py-5 gap-5">
            <SectionTitle title={t('stats.title')} desc={t('stats.desc')} />
            <VehicleDataList />

            <div className="ox-divider-soft" />

            <SectionTitle title={t('paint.title')} desc={t('paint.desc')} />
            <ColorsList />
          </div>

          {/* Checkout dock */}
          <div className="ox-foot shrink-0 px-6 py-5">
            <ButtonsList />
          </div>
        </div>
      </section>
    </main>
  );
}
