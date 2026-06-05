/**
 * VehiclesView — the vehicle-catalog admin (was AdminPanel before the
 * landing-screen split). Keeps a back arrow that returns to the landing
 * screen instead of closing the menu.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { FaArrowLeft, FaFilter, FaMagnifyingGlass, FaXmark } from 'react-icons/fa6';
import { useMenu } from '@/store/MenuContext';
import { useNuiEvent } from '@/hooks/useNuiEvent';
import { fetchNui } from '@/utils/fetchNui';
import type { AdminListResponse, AdminVehicleRow } from '@/types';
import VehicleTable from './VehicleTable';
import AddVehicleModal from './AddVehicleModal';
import ImportModal from './ImportModal';
import EditVehicleModal from './EditVehicleModal';

interface AdminCtxValue {
  data: AdminListResponse | null;
  reload: () => Promise<void>;
}
const Ctx = createContext<AdminCtxValue | null>(null);

export function useAdmin(): AdminCtxValue {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAdmin must be used inside <VehiclesView>');
  return c;
}

interface Props {
  onBack: () => void;
}

export default function VehiclesView({ onBack }: Props) {
  const { closeAdmin, locales } = useMenu();
  const [data, setData] = useState<AdminListResponse | null>(null);

  const [q, setQ]               = useState('');
  const [category, setCategory] = useState<string>('all');
  const [page, setPage]         = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [addOpen, setAddOpen]       = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing]       = useState<AdminVehicleRow | null>(null);

  const [filterOpen, setFilterOpen] = useState(false);
  const [originFilter, setOriginFilter] = useState<'all' | 'static' | 'override'>('all');
  const [sortBy, setSortBy] = useState<'category' | 'name' | 'price-asc' | 'price-desc'>('category');

  const reload = useCallback(async () => {
    const resp = await fetchNui<AdminListResponse>('admin:list');
    if (resp) setData(resp);
  }, []);

  useEffect(() => { reload(); }, [reload]);
  useEffect(() => { setPage(1); }, [q, category, pageSize, originFilter, sortBy]);

  // Live refresh: the server broadcasts the catalog patch on every save
  // (own + other admins) via syncCatalog. The client forwards that into a
  // NUI `admin:catalogChanged` event which we use to refetch.
  useNuiEvent('admin:catalogChanged', () => { reload(); });

  const filtered = useMemo(() => {
    const rows = data?.rows || [];
    const term = q.trim().toLowerCase();
    const out = rows.filter((r) => {
      if (category !== 'all' && r.category !== category) return false;
      if (originFilter !== 'all' && r.origin !== originFilter) return false;
      if (!term) return true;
      return r.model.toLowerCase().includes(term)
          || (r.name  || '').toLowerCase().includes(term)
          || (r.brand || '').toLowerCase().includes(term);
    });
    out.sort((a, b) => {
      if (sortBy === 'name')       return (a.name || a.model).localeCompare(b.name || b.model);
      if (sortBy === 'price-asc')  return (a.price || 0) - (b.price || 0);
      if (sortBy === 'price-desc') return (b.price || 0) - (a.price || 0);
      if (a.category !== b.category) return a.category.localeCompare(b.category);
      return (a.name || a.model).localeCompare(b.name || b.model);
    });
    return out;
  }, [data, q, category, originFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageRows   = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page, pageSize],
  );

  const cats          = data?.categories ?? [];
  const lots          = data?.dealerships ?? [];
  const lotCategories = data?.dealershipCategories ?? {};
  const serverBuild   = data?.serverBuild ?? 0;
  const knownBuilds   = data?.knownBuilds ?? [];

  return (
    <Ctx.Provider value={{ data, reload }}>
      <div className="ox-panel h-full flex flex-col px-6 py-5 gap-4 overflow-hidden">
        <header className="flex items-center justify-between gap-4">
          <button type="button" onClick={onBack}
                  className="flex items-center gap-1.5 text-[13px] font-bold text-ox-subtle hover:text-ox-bright transition-colors">
            <FaArrowLeft size={12} /> Back
          </button>
          <h1 className="text-[20px] font-bold text-ox-bright">
            {locales.admin_title || 'Vehicles Admin'}
          </h1>
          <button type="button" onClick={closeAdmin} aria-label="Close"
                  className="text-ox-subtle hover:text-ox-bright transition-colors leading-none">
            <FaXmark size={20} />
          </button>
        </header>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative flex-1 min-w-[260px]">
            <FaMagnifyingGlass size={12}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-ox-subtle" />
            <input type="text" placeholder="Search"
                   value={q} onChange={(e) => setQ(e.target.value)}
                   className="w-full bg-black border border-white/15 rounded-md pl-9 pr-[68px] py-2 text-[13px] font-semibold text-ox-bright placeholder:text-ox-subtle outline-none focus:border-white/40" />
            {q && (
              <button type="button" onClick={() => setQ('')} aria-label="Clear search"
                      className="absolute right-9 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center text-ox-subtle hover:text-ox-bright hover:bg-white/10 transition-colors">
                <FaXmark size={10} />
              </button>
            )}
            <button type="button" onClick={() => setFilterOpen((o) => !o)} aria-label="Filters"
                    className={`absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
                      filterOpen || originFilter !== 'all' || sortBy !== 'category'
                        ? 'text-ox-bright bg-white/10'
                        : 'text-ox-subtle hover:text-ox-bright hover:bg-white/5'
                    }`}>
              <FaFilter size={12} />
            </button>
            {filterOpen && (
              <div className="absolute right-0 top-[calc(100%+6px)] z-20 ox-panel p-3 flex flex-col gap-3 w-[260px] animate-fade-in">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold text-ox-bright">Filters</span>
                  <button type="button"
                          onClick={() => { setOriginFilter('all'); setSortBy('category'); }}
                          className="text-[11px] font-bold text-ox-subtle hover:text-ox-bright transition-colors">
                    Reset
                  </button>
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-bold text-ox-subtle">Origin</span>
                  <div className="flex gap-1.5">
                    {(['all', 'static', 'override'] as const).map((o) => (
                      <button key={o} type="button" onClick={() => setOriginFilter(o)}
                              className={`flex-1 px-2 py-1 rounded-md text-[11px] font-bold border capitalize transition-colors ${
                                originFilter === o
                                  ? 'bg-ox-bright text-ox-bg border-white'
                                  : 'bg-transparent text-ox-text border-white/15 hover:border-white/40'
                              }`}>
                        {o === 'override' ? 'Edited' : o}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-bold text-ox-subtle">Sort by</span>
                  <select value={sortBy}
                          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                          className="bg-black border border-white/15 rounded-md px-2 py-1.5 text-[12px] font-semibold text-ox-bright outline-none focus:border-white/40">
                    <option value="category">Category</option>
                    <option value="name">Name (A → Z)</option>
                    <option value="price-asc">Price (low → high)</option>
                    <option value="price-desc">Price (high → low)</option>
                  </select>
                </div>
                <button type="button" onClick={() => setFilterOpen(false)}
                        className="ox-btn-blue !px-3 !py-1.5 !text-[12px]">
                  Done
                </button>
              </div>
            )}
          </div>
          <select value={category} onChange={(e) => setCategory(e.target.value)}
                  className="bg-black border border-white/15 rounded-md px-3 py-2 text-[13px] font-semibold text-ox-bright outline-none focus:border-white/40 capitalize">
            <option value="all">All Categories</option>
            {cats.map((c) => <option key={c} value={c} className="capitalize">{c}</option>)}
          </select>
          <button type="button" onClick={() => setImportOpen(true)}
                  className="px-3 py-2 rounded-md text-[13px] font-bold border border-amber-400/60 text-amber-300 hover:bg-amber-400/10 transition-colors whitespace-nowrap">
            Import vehicles
          </button>
          <button type="button" onClick={() => setAddOpen(true)}
                  className="ox-btn-blue">
            + Add
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto pr-1 -mr-1">
          <VehicleTable rows={pageRows} onEdit={setEditing} />
        </div>

        <footer className="flex items-center justify-between gap-3 pt-1 border-t border-white/10 mt-1">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}
                  className="px-3 py-1.5 rounded-md text-[12px] font-bold border border-white/15 text-ox-text disabled:opacity-30 hover:border-white/40 transition-colors">
            ← Previous
          </button>
          <div className="flex items-center gap-3 text-[12px] text-ox-subtle font-semibold">
            <span>Page <span className="text-ox-bright font-bold">{page}</span> of <span className="text-ox-bright font-bold">{totalPages}</span></span>
            <span className="flex items-center gap-1">
              Show
              <select value={pageSize}
                      onChange={(e) => setPageSize(parseInt(e.target.value, 10))}
                      className="bg-black border border-white/15 rounded-md px-1.5 py-0.5 text-[12px] font-semibold text-ox-bright outline-none">
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </span>
            <span>{filtered.length} vehicle{filtered.length === 1 ? '' : 's'}</span>
          </div>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)}
                  className="px-3 py-1.5 rounded-md text-[12px] font-bold border border-white/15 text-ox-text disabled:opacity-30 hover:border-white/40 transition-colors">
            Next →
          </button>
        </footer>
      </div>

      <AnimatePresence>
        {addOpen && (
          <AddVehicleModal key="add" categories={cats} dealerships={lots} lotCategories={lotCategories}
                           knownBuilds={knownBuilds} serverBuild={serverBuild}
                           onClose={() => setAddOpen(false)}
                           onSaved={async () => { await reload(); setAddOpen(false); }} />
        )}
        {importOpen && (
          <ImportModal key="import" framework={data?.framework || ''}
                       onClose={() => setImportOpen(false)}
                       onImported={async () => { await reload(); setImportOpen(false); }} />
        )}
        {editing && (
          <EditVehicleModal key="edit" row={editing} categories={cats} dealerships={lots} lotCategories={lotCategories}
                            knownBuilds={knownBuilds} serverBuild={serverBuild}
                            onClose={() => setEditing(null)}
                            onSaved={async () => { await reload(); setEditing(null); }} />
        )}
      </AnimatePresence>
    </Ctx.Provider>
  );
}

