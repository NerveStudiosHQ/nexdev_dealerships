/**
 * ManagementMenu - shell for the dealership management dashboard.
 *
 * Owns the dealership picker (when the player has access to multiple) and
 * the tab strip. Each tab is its own component under ./tabs/ and gets the
 * active dealership key + a re-fetched snapshot via context.
 */
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  FaArrowLeft, FaCar, FaEyeSlash, FaImages, FaUserTie, FaXmark,
  FaChartLine, FaBoxesStacked, FaTruckRampBox, FaFileInvoiceDollar,
  FaReceipt, FaGear, FaPeopleGroup,
} from 'react-icons/fa6';
import type { IconType } from 'react-icons';
import { useMenu } from '@/store/MenuContext';
import { useEscapeClose } from '@/utils/escape';
import { useModalDepth } from '@/utils/layers';
import { fetchNui } from '@/utils/fetchNui';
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
  // Esc unwinds one layer at a time via the global stack.
  useEscapeClose(managementOpen, closeManagement);
  const modalDepth = useModalDepth();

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

  // !important: a sibling `animate-*` class fills its final opacity, which
  // would otherwise out-rank a plain `opacity-0` and leave the panel visible.
  const hidden = modalDepth > 0 ? '!opacity-0 pointer-events-none' : '';

  return (
    <Ctx.Provider value={ctxValue}>
      <main className={`w-full h-full relative font-sans text-ox-text overflow-hidden ${managementClosing ? 'animate-fade-out' : 'animate-fade-in'}`}>
        <section className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[1320px] h-[790px] transition-opacity duration-200 ${hidden}`}>
          <div className="ox-panel ox-window h-full flex flex-col">
            {/* ══ Header ══ */}
            <header className="ox-head shrink-0 flex items-start justify-between gap-5 px-7 py-5">
              <div className="flex items-start gap-4 min-w-0 flex-1">
                {/* Back button — returns to the admin panel when this menu was
                    opened via admin "Manage"; otherwise exits to the world. */}
                <button
                  type="button"
                  onClick={onBack}
                  title={t('common.back')}
                  className="ox-icon-btn ox-icon-btn-lg mt-0.5"
                >
                  <FaArrowLeft size={15} />
                </button>

                <div className="flex flex-col gap-2.5 min-w-0 flex-1">
                  {/* Title (or lot picker when the player manages several) */}
                  <div className="ox-titles">
                    {items.length === 0 ? (
                      <h1 className="ox-title !text-[26px]">{t('mgmt.title')}</h1>
                    ) : items.length === 1 ? (
                      <h1 className="ox-title !text-[26px]">{items[0].name}</h1>
                    ) : (
                      <Select
                        size="lg"
                        value={activeKey}
                        onChange={setActiveKey}
                        className="tracking-tight self-start"
                        aria-label={t('mgmt.select_dealership')}
                        options={items.map((it) => ({ value: it.key, label: it.name }))}
                      />
                    )}
                    <span className="ox-subtitle">{t('mgmt.subtitle')}</span>
                  </div>

                  {/* Stats row — each fact gets its own bordered tile so the
                      strip reads as data rather than a run-on sentence. */}
                  {snapshot && (
                    <div className="flex items-center gap-2 flex-wrap">
                      {snapshot.ownership?.ownerJob && (
                        <Stat icon={FaUserTie} label={t('mgmt.job')}
                              value={`${snapshot.ownership.ownerJob}${snapshot.ownership.ownerGrade > 0 ? ` (${t('mgmt.grade_plus', snapshot.ownership.ownerGrade)})` : ''}`}
                              capitalize />
                      )}
                      {snapshot.ownership?.ownerIdentifier && (
                        <Stat icon={FaUserTie} label={t('mgmt.owner')} tone="good"
                              value={snapshot.ownership.ownerName || snapshot.ownership.ownerIdentifier} />
                      )}
                      <Stat icon={FaCar} value={String(snapshot.categories.length)}
                            label={snapshot.categories.length === 1 ? t('mgmt.category_one') : t('mgmt.category_many')}
                            leading />
                      <Stat icon={FaImages} value={String(snapshot.displayVehicles.length)}
                            label={t('mgmt.display_count')} leading />
                      {snapshot.hiddenModels.length > 0 && (
                        <Stat icon={FaEyeSlash} value={String(snapshot.hiddenModels.length)}
                              label={t('mgmt.hidden_count')} tone="warn" leading />
                      )}
                    </div>
                  )}
                </div>
              </div>

              <button type="button" onClick={closeManagement} title={t('common.close')}
                      className="ox-icon-btn ox-icon-btn-lg ox-icon-btn-danger">
                <FaXmark size={17} />
              </button>
            </header>

            {/* ══ Tab strip ══ Tabs share the full width of their own chrome
                band; scrolls horizontally rather than squashing on a narrow
                screen. */}
            <div className="ox-tabbar shrink-0 scrollbar-hide">
              {visibleTabs.map((tb) => {
                const Icon = tb.icon;
                const active = tab === tb.id;
                return (
                  <button
                    key={tb.id}
                    type="button"
                    onClick={() => setTab(tb.id)}
                    className={`ox-tab ${active ? 'is-active' : ''}`}
                  >
                    <Icon size={14} className={active ? 'text-ox-bright' : 'text-ox-dim'} />
                    {t(tb.labelKey)}
                  </button>
                );
              })}
            </div>

            {/* ══ Tab body ══ keyed wrapper so React remounts the tab content
                on each switch, which retriggers the fade-in animation. */}
            <div className="ox-body flex-1 min-h-0 overflow-y-auto px-7 py-6">
              {items.length === 0 && (
                <div className="ox-empty animate-fade-in">
                  <span className="ox-empty-title">{t('mgmt.no_access')}</span>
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

/** One fact in the header strip: icon + value + caption, on its own tile. */
function Stat({ icon: Icon, label, value, tone, leading, capitalize }: {
  icon: IconType;
  label: string;
  value: string;
  tone?: 'good' | 'warn';
  /** Put the number before the caption ("3 categories") instead of after. */
  leading?: boolean;
  capitalize?: boolean;
}) {
  const accent =
    tone === 'good' ? 'text-emerald-300' :
    tone === 'warn' ? 'text-amber-300'   :
                      'text-ox-bright';
  return (
    <span className="inline-flex items-center gap-2 h-7 px-2.5 rounded-[8px]
                     bg-[#1e1f23] border border-[#2c2e33] text-[12px] font-semibold whitespace-nowrap">
      <Icon size={11} className={accent} />
      {leading ? (
        <>
          <span className={`font-bold tabular-nums ${accent}`}>{value}</span>
          <span className="text-ox-dim">{label}</span>
        </>
      ) : (
        <>
          <span className="text-ox-dim">{label}</span>
          <span className={`font-bold truncate max-w-[180px] ${accent} ${capitalize ? 'capitalize' : ''}`}>
            {value}
          </span>
        </>
      )}
    </span>
  );
}
