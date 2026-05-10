/**
 * nex_dealerships - root view
 * NEX Development | DONK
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
import type { Locales, Vehicle } from '@/types';
import type { DealershipInfo } from '@/store/MenuContext';

import HeaderText from '@/components/HeaderText';
import SearchInput from '@/components/SearchInput';
import CategoryList from '@/components/CategoryList';
import VehicleList from '@/components/VehicleList';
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
const DEFAULT_SUBTITLE: Record<string, string> = {
  car:     'Browse the showroom and take your pick.',
  bike:    'Two wheels, your call - see what fits.',
  boat:    'Stocked and fueled - cast off whenever you like.',
  air:     'Pre-flight checked and ready on the apron.',
  generic: 'Browse the showroom and take your pick.',
};

export default function App() {
  const menu = useMenu();
  const {
    open, closing,
    financeOpen, financeClosing,
    managementOpen, managementClosing,
    adminOpen, adminClosing,
    sellOpen, sellClosing,
    placementMode, setPlacementMode,
    locales, toggleMenu, vehicles,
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

  useNuiEvent<{ locales: Locales }>('setLocales', ({ locales: l }) => {
    menu.setLocales(l || {});
  });

  useNuiEvent<{ vehicles: Vehicle[] | Record<string, Vehicle>; dealership?: DealershipInfo }>(
    'openMenu',
    ({ vehicles, dealership }) => {
      menu.setDealership(dealership || null);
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (adminOpen)        closeAdmin();
      else if (sellOpen)    closeSell();
      else if (managementOpen) closeManagement();
      else if (financeOpen) closeFinance();
      else if (open)        toggleMenu(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, financeOpen, managementOpen, adminOpen, sellOpen,
      toggleMenu, closeFinance, closeManagement, closeAdmin, closeSell]);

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
    <main className={`w-screen h-screen relative font-sans text-ox-text overflow-hidden ${closing ? 'animate-fade-out' : 'animate-fade-in'}`}>
      {/* Ambient background vignette */}
      <div
        className="absolute inset-0 pointer-events-none animate-fade-in"
        style={{
          background:
            'radial-gradient(70% 90% at 50% 50%, rgba(11,17,26,0) 0%, rgba(9,9,11,0.86) 100%)',
        }}
      />
      {/* Subtle accent glow on the left edge */}
      <div
        className="absolute left-0 top-1/2 -translate-y-1/2 w-[40vw] h-[60vh] pointer-events-none opacity-40"
        style={{
          background:
            'radial-gradient(closest-side, rgba(255,255,255,0.06), transparent 70%)',
        }}
      />

      {/* LEFT — vehicle list, unified panel from top to bottom */}
      <section className="absolute left-[2.5vw] top-[6vh] bottom-[6vh] w-[22vw]">
        <div className="ox-panel h-full flex flex-col gap-6 px-8 py-8">
          <HeaderText
            title={menu.dealership?.name || locales.main_title || 'Vehicle Dealership'}
            subtitle={locales.main_subtitle || DEFAULT_SUBTITLE[dominantDomain]}
          />
          <SearchInput placeholder={locales.search || 'Search by name'} />
          <CategoryList />
          <div className="flex-1 min-h-0">
            <VehicleList />
          </div>
        </div>
      </section>

      {/* RIGHT — selection details + purchase actions, unified panel */}
      <section className="absolute right-[2.5vw] top-[6vh] w-[22vw] max-h-[88vh]">
        <div className="ox-panel flex flex-col gap-6 px-8 py-8 overflow-y-auto">
          <VehicleSummary />

          <SectionTitle
            title={locales.colors || 'Paint'}
            desc={locales.colors_desc || 'Pick a primary paint colour for the live preview.'}
          />
          <ColorsList />

          <ButtonsList />
        </div>
      </section>

      {/* Watermark */}
      <span className="absolute right-4 bottom-3 text-[10px] font-mono font-medium tracking-wider text-white/35 pointer-events-none select-none">
        nex_dealerships
      </span>
    </main>
  );
}
