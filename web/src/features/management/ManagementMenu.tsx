/**
 * ManagementMenu - shell for the dealership management dashboard.
 *
 * Owns the dealership picker (when the player has access to multiple) and
 * the tab strip. Each tab is its own component under ./tabs/ and gets the
 * active dealership key + a re-fetched snapshot via context.
 */
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  FaBuilding, FaCar, FaEyeSlash, FaImages, FaUserTie,
} from 'react-icons/fa6';
import { useMenu } from '@/store/MenuContext';
import { fetchNui } from '@/utils/fetchNui';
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

const TABS: Array<{ id: TabId; label: string; key: keyof MgmtTabsConfig }> = [
  { id: 'dashboard', label: 'Dashboard',        key: 'Dashboard' },
  { id: 'vehicles',  label: 'Vehicles',         key: 'Vehicles' },
  { id: 'employees', label: 'Employees',        key: 'Vehicles' },   // gated by mgmt access
  { id: 'stock',     label: 'Stock',            key: 'Vehicles' },
  { id: 'restock',   label: 'Restock',          key: 'Vehicles' },
  { id: 'display',   label: 'Display Vehicles', key: 'DisplayVehicles' },
  { id: 'orders',    label: 'Loans',            key: 'Orders' },     // financed loans
  { id: 'sales',     label: 'Sales',            key: 'Sales' },
  { id: 'settings',  label: 'Settings',         key: 'Settings' },
];

export default function ManagementMenu() {
  const { managementOpen, managementClosing, managementBoot, closeManagement, locales } = useMenu();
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

  const visibleTabs = TABS.filter((t) => managementBoot?.tabs?.[t.key] !== false);

  const ctxValue: MgmtCtx = { dealershipKey: activeKey, snapshot, reloadSnapshot };

  return (
    <Ctx.Provider value={ctxValue}>
      <main className={`w-screen h-screen relative font-sans text-ox-text overflow-hidden ${managementClosing ? 'animate-fade-out' : 'animate-fade-in'}`}>
        <div className="absolute inset-0 pointer-events-none animate-fade-in"
             style={{ background: 'radial-gradient(70% 90% at 50% 50%, rgba(11,17,26,0) 0%, rgba(0,0,0,0.86) 100%)' }} />

        <section className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[50vw] min-w-[720px] max-w-[1080px] max-h-[68vh] h-[560px]">
          <div className="ox-panel h-full flex flex-col px-6 py-5 gap-4 overflow-hidden">
            {/* Header */}
            <header className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0 flex-1">
                {/* Building icon plate */}
                <div className="w-12 h-12 rounded-[12px] bg-white/8 border border-white/10 flex items-center justify-center shrink-0">
                  <FaBuilding size={20} className="text-ox-bright" />
                </div>

                <div className="flex flex-col gap-1 min-w-0 flex-1">
                  {/* Title + lot picker */}
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    {items.length === 0 ? (
                      <h1 className="text-[24px] font-bold tracking-tight text-ox-bright">
                        {locales.mgmt_title || 'Dealership Management'}
                      </h1>
                    ) : items.length === 1 ? (
                      <h1 className="text-[24px] font-bold tracking-tight text-ox-bright truncate">
                        {items[0].name}
                      </h1>
                    ) : (
                      <select
                        value={activeKey}
                        onChange={(e) => setActiveKey(e.target.value)}
                        className="bg-transparent border border-white/15 rounded-md px-2 py-1 text-[20px] font-bold tracking-tight text-ox-bright outline-none focus:border-white/40 hover:border-white/30 cursor-pointer"
                      >
                        {items.map((it) => (
                          <option key={it.key} value={it.key}>{it.name}</option>
                        ))}
                      </select>
                    )}

                    {/* Lot id chip + status */}
                    {activeKey && (
                      <span className="text-[10px] font-mono font-bold uppercase text-ox-subtle bg-white/5 border border-white/10 rounded-md px-2 py-0.5 tracking-wider">
                        {activeKey}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-400/30 rounded-full px-2 py-0.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Active
                    </span>
                  </div>

                  {/* Stats row */}
                  {snapshot && (
                    <div className="flex items-center gap-3 flex-wrap text-[11px] text-ox-subtle font-semibold pt-1">
                      {snapshot.ownership?.ownerJob && (
                        <>
                          <span className="inline-flex items-center gap-1.5">
                            <FaUserTie size={11} className="text-ox-bright" />
                            <span className="text-ox-text">Job:</span>
                            <span className="text-ox-bright font-bold capitalize">
                              {snapshot.ownership.ownerJob}
                              {snapshot.ownership.ownerGrade > 0 ? ` (grade ${snapshot.ownership.ownerGrade}+)` : ''}
                            </span>
                          </span>
                          <Bullet />
                        </>
                      )}
                      {snapshot.ownership?.ownerIdentifier && (
                        <>
                          <span className="inline-flex items-center gap-1.5">
                            <FaUserTie size={11} className="text-emerald-300" />
                            <span className="text-ox-text">Owner:</span>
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
                        <span>{snapshot.categories.length === 1 ? 'category' : 'categories'}</span>
                      </span>
                      <Bullet />
                      <span className="inline-flex items-center gap-1.5">
                        <FaImages size={11} className="text-ox-bright" />
                        <span className="text-ox-bright font-bold">{snapshot.displayVehicles.length}</span>
                        <span>display</span>
                      </span>
                      {snapshot.hiddenModels.length > 0 && (
                        <>
                          <Bullet />
                          <span className="inline-flex items-center gap-1.5">
                            <FaEyeSlash size={11} className="text-amber-300" />
                            <span className="text-amber-300 font-bold">{snapshot.hiddenModels.length}</span>
                            <span>hidden</span>
                          </span>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <button type="button" onClick={closeManagement}
                      className="ox-btn !px-3 !py-2 !text-[13px] shrink-0">Close</button>
            </header>

            {/* Tab strip */}
            <div className="flex gap-1.5 border-b border-white/10 pb-0 -mx-1 px-1 overflow-x-auto scrollbar-hide">
              {visibleTabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`px-3 py-2 text-[13px] font-bold border-b-2 transition-colors whitespace-nowrap ${
                    tab === t.id
                      ? 'border-ox-bright text-ox-bright'
                      : 'border-transparent text-ox-subtle hover:text-ox-text'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Tab body */}
            <div className="flex-1 min-h-0 overflow-y-auto pr-1 -mr-1">
              {items.length === 0 && (
                <div className="text-[15px] text-ox-subtle font-medium">
                  {locales.mgmt_no_access || 'You are not authorised to manage any dealership.'}
                </div>
              )}

              {items.length > 0 && activeKey && (
                <>
                  {tab === 'dashboard' && <DashboardTab />}
                  {tab === 'vehicles'  && <VehiclesTab />}
                  {tab === 'employees' && <EmployeesTab />}
                  {tab === 'stock'     && <StockTab />}
                  {tab === 'restock'   && <RestockTab />}
                  {tab === 'display'   && <DisplayVehiclesTab />}
                  {tab === 'orders'    && <OrdersTab />}
                  {tab === 'sales'     && <SalesTab />}
                  {tab === 'settings'  && <SettingsTab />}
                </>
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
