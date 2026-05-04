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
import VehicleDataList from '@/components/VehicleDataList';
import ColorsList from '@/components/ColorsList';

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
  const { open, locales, toggleMenu, vehicles } = menu;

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

  useEffect(() => { fetchNui('loaded'); }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') toggleMenu(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleMenu]);

  if (!open) return null;

  return (
    <main className="w-screen h-screen relative font-sans text-ox-text overflow-hidden">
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

      {/* LEFT — browse + actions */}
      <section className="absolute left-[2.5vw] top-[2.5vw] bottom-[2.5vw] w-[32vw] flex flex-col gap-5 animate-slide-in-left">
        <HeaderText
          title={menu.dealership?.name || locales.main_title || 'Vehicle Dealership'}
          subtitle={locales.main_subtitle || DEFAULT_SUBTITLE[dominantDomain]}
        />

        <SearchInput placeholder={locales.search || 'Search by name'} />

        <CategoryList />

        <div className="flex-1 min-h-0">
          <VehicleList />
        </div>

        <ButtonsList />
      </section>

      {/* RIGHT — selected vehicle deep-dive */}
      <section className="absolute right-[2.5vw] top-[2.5vw] bottom-[2.5vw] w-[26vw] flex flex-col gap-5 animate-slide-in-right">
        <VehicleSummary />

        <SectionTitle
          title={locales.specification || 'Performance'}
          desc={locales.specification_desc || 'Live performance metrics for the selected vehicle.'}
        />
        <VehicleDataList />

        <SectionTitle
          title={locales.colors || 'Paint'}
          desc={locales.colors_desc || 'Pick a primary paint colour for the live preview.'}
        />
        <ColorsList />
      </section>

      {/* Watermark */}
      <span className="absolute right-4 bottom-3 text-[10px] font-mono font-medium uppercase tracking-[0.2em] text-white/35 pointer-events-none select-none">
        nex_dealerships
      </span>
    </main>
  );
}
