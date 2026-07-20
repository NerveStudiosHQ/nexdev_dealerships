/**
 * nexdev_dealerships - menu state container
 *
 * State management. The action layer (setVehicle / setCategory) only updates
 * `activeVehicle`. A useEffect watches activeVehicle and fetches the stats
 * via NUI - that decouples "what is selected" from "what stats are visible"
 * and guarantees the right-side panel always reflects the current selection,
 * even under fast clicks (the effect cancels stale fetches).
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { fetchNui } from '@/utils/fetchNui';
import { setActiveLocale } from '@/locale';
import type { BuildInfo, FinanceConfig, Locales, MgmtBootPayload, Vehicle, VehicleStats } from '@/types';

const DEFAULT_STATS: VehicleStats = {
  speed: 50,
  acceleration: 50,
  handling: 50,
  braking: 50,
  traction: 50,
};

export const COLOR_PALETTE = [
  '#FFFFFF', '#E478FF', '#FF7880', '#78AEFF', '#78FFC6',
  '#93FF78', '#FFA978', '#232323', '#78B3FF', '#FF78AA',
  '#8178FF', '#E0FF78', '#FF7878', '#FF0000', '#370045',
  '#8400A5', '#9C6A6B', '#809F7C', '#000000',
];

const CATEGORY_ORDER = [
  'compacts', 'sedans', 'suvs', 'coupes', 'muscle', 'sportsclassics',
  'sports', 'super', 'motorcycles', 'offroad', 'industrial', 'utility',
  'vans', 'cycles', 'boats', 'helicopters', 'planes', 'service',
  'emergency', 'military', 'commercial', 'openwheel',
];

export interface DealershipInfo {
  key: string;
  name: string;
}

// Single duration used for every menu's exit fade so the global timing
// stays consistent. Matches the tailwind 'fade-out' keyframe (180ms).
export const FADE_OUT_MS = 180;

interface MenuState {
  open: boolean;
  closing: boolean;
  financeOpen: boolean;
  financeClosing: boolean;
  managementOpen: boolean;
  managementClosing: boolean;
  managementBoot: MgmtBootPayload | null;
  adminOpen: boolean;
  adminClosing: boolean;
  sellOpen: boolean;
  sellClosing: boolean;
  placementMode: boolean;
  vehicles: Vehicle[];
  categories: string[];
  activeCategory: string;
  activeVehicle: Vehicle | null;
  vehicleData: VehicleStats;
  locales: Locales;
  searchTerm: string;
  dealership: DealershipInfo | null;
  financeConfig: FinanceConfig | null;
  buildInfo: BuildInfo | null;
}

interface MenuContextValue extends MenuState {
  setLocales: (locales: Locales) => void;
  setVehicles: (vehicles: Vehicle[] | Record<string, Vehicle>) => void;
  setDealership: (info: DealershipInfo | null) => void;
  setBuildInfo: (info: BuildInfo | null) => void;
  setCategory: (category: string) => void;
  setVehicle: (vehicle: Vehicle) => void;
  setSearchTerm: (term: string) => void;
  toggleMenu: (open: boolean) => void;
  close: () => void;
  openFinance: () => void;
  closeFinance: () => void;
  refreshFinanceConfig: () => Promise<void>;
  openManagement: (boot: MgmtBootPayload) => void;
  closeManagement: () => void;
  openAdmin: () => void;
  closeAdmin: () => void;
  openSell: () => void;
  closeSell: () => void;
  setPlacementMode: (on: boolean) => void;
}

const MenuContext = createContext<MenuContextValue | null>(null);

// Type guard - the Lua callback may return false on failure
function isStatsObject(x: unknown): x is VehicleStats {
  return !!x && typeof x === 'object' && !Array.isArray(x)
      && 'speed' in (x as object);
}

export function MenuProvider({ children }: { children: ReactNode }) {
  const [open, setOpen]                       = useState(false);
  const [closing, setClosing]                 = useState(false);
  const [financeOpen, setFinanceOpen]         = useState(false);
  const [financeClosing, setFinanceClosing]   = useState(false);
  const [managementClosing, setManagementClosing] = useState(false);
  const [adminClosing, setAdminClosing]       = useState(false);
  const [vehicles, setVehiclesState]          = useState<Vehicle[]>([]);
  const [categories, setCategories]           = useState<string[]>([]);
  const [activeCategory, setActiveCategory]   = useState<string>('');
  const [activeVehicle, setActiveVehicle]     = useState<Vehicle | null>(null);
  const [vehicleData, setVehicleData]         = useState<VehicleStats>(DEFAULT_STATS);
  const [locales, setLocalesState]            = useState<Locales>({});
  const [searchTerm, setSearchTerm]           = useState<string>('');
  const [dealership, setDealershipState]      = useState<DealershipInfo | null>(null);
  const [financeConfig, setFinanceConfig]     = useState<FinanceConfig | null>(null);
  const [buildInfo, setBuildInfoState]        = useState<BuildInfo | null>(null);
  const [managementOpen, setManagementOpen]   = useState(false);
  const [managementBoot, setManagementBoot]   = useState<MgmtBootPayload | null>(null);
  const [adminOpen, setAdminOpen]             = useState(false);
  const [sellOpen, setSellOpen]               = useState(false);
  const [sellClosing, setSellClosing]         = useState(false);
  const [placementMode, setPlacementMode]     = useState(false);

  // ---------------------------------------------------------------------------
  // Stats fetch effect: whenever the active vehicle changes, ask Lua for its
  // performance numbers. Cancellation flag prevents a stale response from
  // overwriting the panel after the user has already clicked another car.
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!activeVehicle) {
      setVehicleData(DEFAULT_STATS);
      return;
    }

    let cancelled = false;
    (async () => {
      const resp = await fetchNui<VehicleStats | false>('selectVehicle', activeVehicle);
      if (cancelled) return;
      if (isStatsObject(resp)) {
        setVehicleData(resp);
      }
    })();

    return () => { cancelled = true; };
  }, [activeVehicle?.model]);

  // ---------------------------------------------------------------------------
  // Actions - all synchronous. They only set state; the effect above handles
  // the NUI side-effect.
  // ---------------------------------------------------------------------------
  const setLocales = useCallback((next: Locales) => {
    // Feed the module-level store t() reads from, then bump React state so
    // every context consumer re-renders with the fresh strings.
    setActiveLocale(next || {});
    setLocalesState(next || {});
  }, []);

  const setDealership = useCallback((info: DealershipInfo | null) => {
    setDealershipState(info);
  }, []);

  const setBuildInfo = useCallback((info: BuildInfo | null) => {
    setBuildInfoState(info);
  }, []);

  const toggleMenu = useCallback((next: boolean) => {
    if (next) {
      setClosing(false);
      setOpen(true);
      return;
    }
    // Closing: trigger fade-out, fire NUI close immediately so the game can
    // release focus, then drop the mount once the animation finishes.
    setClosing(true);
    fetchNui('closeMenu');
    window.setTimeout(() => { setOpen(false); setClosing(false); }, FADE_OUT_MS);
  }, []);

  const close = useCallback(() => {
    setClosing(true);
    window.setTimeout(() => { setOpen(false); setClosing(false); }, FADE_OUT_MS);
  }, []);

  const refreshFinanceConfig = useCallback(async () => {
    const cfg = await fetchNui<FinanceConfig | null>('finance:config');
    if (cfg && typeof cfg === 'object') setFinanceConfig(cfg);
    else setFinanceConfig({ enabled: false });
  }, []);

  const openFinance = useCallback(() => {
    setFinanceClosing(false);
    setFinanceOpen(true);
    setOpen(false);
    setAdminOpen(false);
    setManagementOpen(false);
    setSellOpen(false);
  }, []);

  const closeFinance = useCallback(() => {
    setFinanceClosing(true);
    fetchNui('closeFinanceMenu');
    window.setTimeout(() => {
      setFinanceOpen(false); setFinanceClosing(false);
    }, FADE_OUT_MS);
  }, []);

  const openManagement = useCallback((boot: MgmtBootPayload) => {
    setManagementClosing(false);
    setManagementBoot(boot);
    setManagementOpen(true);
    // Close every other view so the routing precedence in App.tsx
    // (admin > management > sell > finance > dealership) actually
    // lands on the management menu.
    setOpen(false);
    setFinanceOpen(false);
    setAdminOpen(false);
    setSellOpen(false);
  }, []);

  const closeManagement = useCallback(() => {
    setManagementClosing(true);
    fetchNui('closeManagement');
    window.setTimeout(() => {
      setManagementOpen(false); setManagementBoot(null); setManagementClosing(false);
    }, FADE_OUT_MS);
  }, []);

  const openAdmin = useCallback(() => {
    setAdminClosing(false);
    setAdminOpen(true);
    setOpen(false);
    setFinanceOpen(false);
    setManagementOpen(false);
  }, []);

  const closeAdmin = useCallback(() => {
    setAdminClosing(true);
    fetchNui('closeAdmin');
    window.setTimeout(() => {
      setAdminOpen(false); setAdminClosing(false);
    }, FADE_OUT_MS);
  }, []);

  const openSell = useCallback(() => {
    setSellClosing(false);
    setSellOpen(true);
    setOpen(false);
    setFinanceOpen(false);
    setManagementOpen(false);
    setAdminOpen(false);
  }, []);

  const closeSell = useCallback(() => {
    setSellClosing(true);
    fetchNui('closeSellMenu');
    window.setTimeout(() => {
      setSellOpen(false); setSellClosing(false);
    }, FADE_OUT_MS);
  }, []);

  const setVehicle = useCallback((vehicle: Vehicle) => {
    if (!vehicle) return;
    setActiveVehicle((current) =>
      current && current.model === vehicle.model ? current : vehicle
    );
  }, []);

  const setVehicles = useCallback((next: Vehicle[] | Record<string, Vehicle>) => {
    const list = Array.isArray(next) ? next : Object.values(next || {});
    const filtered = list
      .filter((v): v is Vehicle => !!v && typeof v.model === 'string')
      .sort((a, b) => {
        const ai = CATEGORY_ORDER.indexOf(a.category);
        const bi = CATEGORY_ORDER.indexOf(b.category);
        const ax = ai === -1 ? CATEGORY_ORDER.length : ai;
        const bx = bi === -1 ? CATEGORY_ORDER.length : bi;
        if (ax !== bx) return ax - bx;
        const an = (a.name || '').localeCompare(b.name || '');
        if (an !== 0) return an;
        return (a.price || 0) - (b.price || 0);
      });
    setVehiclesState(filtered);

    const seen = new Set<string>();
    for (const v of filtered) if (v.category) seen.add(v.category);
    const ordered = [
      ...CATEGORY_ORDER.filter((c) => seen.has(c)),
      ...[...seen].filter((c) => !CATEGORY_ORDER.includes(c)),
    ];
    setCategories(ordered);

    const firstCategory = ordered[0] || '';
    setActiveCategory(firstCategory);
    setSearchTerm('');

    const first = filtered.find((v) => v.category === firstCategory) || filtered[0] || null;
    setActiveVehicle(first);   // effect will fetch stats
  }, []);

  const setCategory = useCallback((category: string) => {
    setActiveCategory(category);
    setSearchTerm('');
    setActiveVehicle((current) => {
      const inCat = vehicles.filter((v) => v.category === category);
      const next = inCat[0] || current;
      return next || current;
    });
  }, [vehicles]);

  const value = useMemo<MenuContextValue>(() => ({
    open,
    closing,
    financeOpen,
    financeClosing,
    managementOpen,
    managementClosing,
    managementBoot,
    adminOpen,
    adminClosing,
    sellOpen,
    sellClosing,
    placementMode,
    vehicles,
    categories,
    activeCategory,
    activeVehicle,
    vehicleData,
    locales,
    searchTerm,
    dealership,
    financeConfig,
    buildInfo,
    setLocales,
    setVehicles,
    setDealership,
    setBuildInfo,
    setCategory,
    setVehicle,
    setSearchTerm,
    toggleMenu,
    close,
    openFinance,
    closeFinance,
    refreshFinanceConfig,
    openManagement,
    closeManagement,
    openAdmin,
    closeAdmin,
    openSell,
    closeSell,
    setPlacementMode,
  }), [
    open, closing, financeOpen, financeClosing, managementOpen, managementClosing, managementBoot,
    adminOpen, adminClosing, sellOpen, sellClosing, placementMode, vehicles, categories, activeCategory, activeVehicle,
    vehicleData, locales, searchTerm, dealership, financeConfig, buildInfo,
    setLocales, setVehicles, setDealership, setBuildInfo, setCategory, setVehicle, toggleMenu, close,
    openFinance, closeFinance, refreshFinanceConfig, openManagement, closeManagement, openAdmin, closeAdmin,
    openSell, closeSell,
  ]);

  return <MenuContext.Provider value={value}>{children}</MenuContext.Provider>;
}

export function useMenu() {
  const ctx = useContext(MenuContext);
  if (!ctx) throw new Error('useMenu must be used inside <MenuProvider>');
  return ctx;
}
