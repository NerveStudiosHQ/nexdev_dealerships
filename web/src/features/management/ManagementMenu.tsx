/**
 * ManagementMenu - shell for the dealership management dashboard.
 *
 * Owns the dealership picker (when the player has access to multiple) and
 * the tab strip. Each tab is its own component under ./tabs/ and gets the
 * active dealership key + a re-fetched snapshot via context.
 */
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  FaArrowLeft, FaCar, FaEyeSlash, FaImages, FaUserTie,
  FaChartLine, FaBoxesStacked, FaTruckRampBox, FaFileInvoiceDollar,
  FaReceipt, FaGear, FaPeopleGroup,
} from 'react-icons/fa6';
import type { IconType } from 'react-icons';
import { useMenu } from '@/store/MenuContext';
import { fetchNui } from '@/utils/fetchNui';
import Aurora from '@/components/Aurora';
import Select from '@/components/Select';
import { t } from '@/locale';
import type {
  MgmtDealershipListItem,
  MgmtDealershipSnapshot,
  MgmtTabsConfig,
} from '@/types';
import DashboardTab from './tabs/Dashboard';
import VehiclesTab from './tabs/Vehicles';
import DisplayVehiclesTab from './tabs/DisplayVehicles';
import OrdersTab from './tabs/Orders';
import SalesTab from './tabs/Sales';
import SettingsTab from './tabs/Settings';
import EmployeesTab from './tabs/Employees';
import StockTab from './tabs/Stock';
import RestockTab from './tabs/Restock';

type TabId =
  | 'dashboard' | 'vehicles' | 'display' | 'employees' | 'stock'
  | 'restock' | 'orders' | 'sales' | 'settings';

interface MgmtCtx {
  dealershipKey: string;
  snapshot: MgmtDealershipSnapshot | null;
  reloadSnapshot: () => Promise<void>;
}

const Ctx = createContext<MgmtCtx | null>(null);

export function useMgmt(): MgmtCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useMgmt must be used inside <ManagementMenu>');
  return c;
}

const TABS: Array<{ id: TabId; labelKey: string; key: keyof MgmtTabsConfig; icon: IconType }> = [
  { id: 'dashboard', labelKey: 'mgmt.tabs.dashboard', key: 'Dashboard',        icon: FaChartLine },
  { id: 'vehicles',  labelKey: 'mgmt.tabs.vehicles',  key: 'Vehicles',         icon: FaCar },
  { id: 'employees', labelKey: 'mgmt.tabs.employees', key: 'Vehicles',         icon: FaPeopleGroup },   // gated by mgmt access
  { id: 'stock',     labelKey: 'mgmt.tabs.stock',     key: 'Vehicles',         icon: FaBoxesStacked },
  { id: 'restock',   labelKey: 'mgmt.tabs.restock',   key: 'Vehicles',         icon: FaTruckRampBox },
  { id: 'display',   labelKey: 'mgmt.tabs.display',   key: 'DisplayVehicles',  icon: FaImages },
  { id: 'orders',    labelKey: 'mgmt.tabs.loans',     key: 'Orders',           icon: FaFileInvoiceDollar }, // financed loans
  { id: 'sales',     labelKey: 'mgmt.tabs.sales',     key: 'Sales',            icon: FaReceipt },
  { id: 'settings',  labelKey: 'mgmt.tabs.settings',  key: 'Settings',         icon: FaGear },
];

export default function ManagementMenu() {
  const { managementOpen, managementClosing, managementBoot, closeManagement } = useMenu();
  const [items, setItems]               = useState<MgmtDealershipListItem[]>([]);
  const [activeKey, setActiveKey]       = useState<string>('');
  const [snapshot, setSnapshot]         = useState<MgmtDealershipSnapshot | null>(null);
  const [tab, setTab]                   = useState<TabId>('dashboard');

  // Boot: if the open payload included `items` (admin Manage shortcut),
  // use them directly — admins don't show up in the job-based picker
  // server-side, so refetching would yield an empty list. For everyone
  // else, hit the server for the labelled list.
  useEffect(() => {
    if (!managementOpen) return;
    if (managementBoot?.items && managementBoot.items.length > 0) {
      setItems(managementBoot.items);
      setActiveKey(managementBoot.selectedKey || managementBoot.items[0].key);
      return;
    }
    let cancelled = false;
    (async () => {
      const resp = await fetchNui<{ enabled: boolean; items: MgmtDealershipListItem[] }>('mgmt:listDealerships');
      if (cancelled) return;
      const list = resp?.items || [];
      setItems(list);
      const wanted = managementBoot?.selectedKey;
      const initial = (wanted && list.find((it) => it.key === wanted))
        ? wanted
        : (list[0]?.key || '');
      setActiveKey(initial);
    })();
    return () => { cancelled = true; };
  }, [managementOpen, managementBoot]);

  const reloadSnapshot = useMemo(() => async () => {
    if (!activeKey) return;
    const resp = await fetchNui<{ ok: boolean; dealership: MgmtDealershipSnapshot }>('mgmt:loadDealership', { key: activeKey });
    if (resp?.ok) setSnapshot(resp.dealership);
  }, [activeKey]);

  useEffect(() => { reloadSnapshot(); }, [reloadSnapshot]);

  // ESC closes
  useEffect(() => {
    if (!managementOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeManagement(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [managementOpen, closeManagement]);

  if (!managementOpen && !managementClosing) return null;

  // Back: if we got here from the admin "Manage" button, return to the admin
  // panel (the Lua side closes this menu and reopens admin). Otherwise there's
  // no parent screen, so back simply exits the dashboard.
  const onBack = () => {
    if (managementBoot?.fromAdmin) {
      fetchNui('management:backToAdmin');
    } else {
      closeManagement();
    }
  };

  const visibleTabs = TABS.filter((tb) => managementBoot?.tabs?.[tb.key] !== false);

  const ctxValue: MgmtCtx = { dealershipKey: activeKey, snapshot, reloadSnapshot };

  return (
    <Ctx.Provider value={ctxValue}>
      <main className={`w-screen h-screen relative font-sans text-ox-text overflow-hidden ${managementClosing ? 'animate-fade-out' : 'animate-fade-in'}`}>
        <Aurora variant="center" />

        <section className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[54vw] min-w-[820px] max-w-[1160px] max-h-[68vh] h-[560px]">
          <div className="ox-panel h-full flex flex-col px-6 py-5 gap-4 overflow-hidden">
            {/* Header */}
            <header className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0 flex-1">
                {/* Back button — returns to the admin panel when this menu was
                    opened via admin "Manage"; otherwise exits to the world. */}
                <button
                  type="button"
                  onClick={onBack}
                  title={t('common.back')}
                  className="shrink-0 mt-0.5 w-9 h-9 rounded-[10px] flex items-center justify-center text-ox-subtle hover:text-ox-bright hover:bg-white/10 border border-white/10 transition-colors"
                >
                  <FaArrowLeft size={14} />
                </button>

                <div className="flex flex-col gap-1 min-w-0 flex-1">
                  {/* Title + lot picker */}
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    {items.length === 0 ? (
                      <h1 className="text-[24px] font-bold tracking-tight text-ox-bright">
                        {t('mgmt.title')}
                      </h1>
                    ) : items.length === 1 ? (
                      <h1 className="text-[24px] font-bold tracking-tight text-ox-bright truncate">
                        {items[0].name}
                      </h1>
                    ) : (
                      <Select
                        size="lg"
                        value={activeKey}
                        onChange={setActiveKey}
                        className="tracking-tight"
                        aria-label={t('mgmt.select_dealership')}
                        options={items.map((it) => ({ value: it.key, label: it.name }))}
                      />
                    )}
                  </div>

                  {/* Stats row */}
                  {snapshot && (
                    <div className="flex items-center gap-3 flex-wrap text-[11px] text-ox-subtle font-semibold pt-1">
                      {snapshot.ownership?.ownerJob && (
                        <>
                          <span className="inline-flex items-center gap-1.5">
                            <FaUserTie size={11} className="text-ox-bright" />
                            <span className="text-ox-text">{t('mgmt.job')}</span>
                            <span className="text-ox-bright font-bold capitalize">
                              {snapshot.ownership.ownerJob}
                              {snapshot.ownership.ownerGrade > 0 ? ` (${t('mgmt.grade_plus', snapshot.ownership.ownerGrade)})` : ''}
                            </span>
                          </span>
                          <Bullet />
                        </>
                      )}
                      {snapshot.ownership?.ownerIdentifier && (
                        <>
                          <span className="inline-flex items-center gap-1.5">
                            <FaUserTie size={11} className="text-emerald-300" />
                            <span className="text-ox-text">{t('mgmt.owner')}</span>
                            <span className="text-emerald-300 font-bold">
                              {snapshot.ownership.ownerName || snapshot.ownership.ownerIdentifier}
                            </span>
                          </span>
                          <Bullet />
                        </>
                      )}
                      <span className="inline-flex items-center gap-1.5">
                        <FaCar size={11} className="text-ox-bright" />
                        <span className="text-ox-bright font-bold">{snapshot.categories.length}</span>
                        <span>{snapshot.categories.length === 1 ? t('mgmt.category_one') : t('mgmt.category_many')}</span>
                      </span>
                      <Bullet />
                      <span className="inline-flex items-center gap-1.5">
                        <FaImages size={11} className="text-ox-bright" />
                        <span className="text-ox-bright font-bold">{snapshot.displayVehicles.length}</span>
                        <span>{t('mgmt.display_count')}</span>
                      </span>
                      {snapshot.hiddenModels.length > 0 && (
                        <>
                          <Bullet />
                          <span className="inline-flex items-center gap-1.5">
                            <FaEyeSlash size={11} className="text-amber-300" />
                            <span className="text-amber-300 font-bold">{snapshot.hiddenModels.length}</span>
                            <span>{t('mgmt.hidden_count')}</span>
                          </span>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <button type="button" onClick={closeManagement}
                      className="ox-btn !px-3 !py-2 !text-[13px] shrink-0">{t('common.close')}</button>
            </header>

            {/* Tab strip — single row. Compact padding + the wider panel keep
                all tabs (incl. Settings) on one line; on a very narrow screen it
                scrolls horizontally rather than wrapping to a second row. */}
            <div className="flex gap-1 border-b border-white/10 -mx-1 px-1 overflow-x-auto scrollbar-hide">
              {visibleTabs.map((tb) => {
                const Icon = tb.icon;
                const active = tab === tb.id;
                return (
                  <button
                    key={tb.id}
                    type="button"
                    onClick={() => setTab(tb.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-2.5 text-[12.5px] font-bold border-b-2 transition-colors whitespace-nowrap rounded-t-md ${
                      active
                        ? 'border-ox-bright text-ox-bright bg-white/[0.06]'
                        : 'border-transparent text-ox-subtle hover:text-ox-text hover:bg-white/[0.03]'
                    }`}
                  >
                    <Icon size={13} className={active ? 'text-ox-bright' : 'text-ox-subtle'} />
                    {t(tb.labelKey)}
                  </button>
                );
              })}
            </div>

            {/* Tab body — keyed wrapper so React remounts the tab content
                on each switch, which retriggers the fade-in animation. */}
            <div className="flex-1 min-h-0 overflow-y-auto pr-1 -mr-1">
              {items.length === 0 && (
                <div className="text-[15px] text-ox-subtle font-medium animate-fade-in">
                  {t('mgmt.no_access')}
                </div>
              )}

              {items.length > 0 && activeKey && (
                <div key={tab} className="animate-fade-in">
                  {tab === 'dashboard' && <DashboardTab />}
                  {tab === 'vehicles'  && <VehiclesTab />}
                  {tab === 'employees' && <EmployeesTab />}
                  {tab === 'stock'     && <StockTab />}
                  {tab === 'restock'   && <RestockTab />}
                  {tab === 'display'   && <DisplayVehiclesTab />}
                  {tab === 'orders'    && <OrdersTab />}
                  {tab === 'sales'     && <SalesTab />}
                  {tab === 'settings'  && <SettingsTab />}
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
    </Ctx.Provider>
  );
}

function Bullet() {
  return <span className="w-1 h-1 rounded-full bg-ox-subtle/40" />;
}
