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
import Select from '@/components/Select';
import VehicleTable from './VehicleTable';
import AddVehicleModal from './AddVehicleModal';
import ImportModal from './ImportModal';
import EditVehicleModal from './EditVehicleModal';
import { t } from '@/locale';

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
  const { closeAdmin } = useMenu();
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
            <FaArrowLeft size={12} /> {t('common.back')}
          </button>
          <h1 className="text-[20px] font-bold text-ox-bright">
            {t('admin.title')}
          </h1>
          <button type="button" onClick={closeAdmin} aria-label={t('common.close')}
                  className="text-ox-subtle hover:text-ox-bright transition-colors leading-none">
            <FaXmark size={20} />
          </button>
        </header>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative flex-1 min-w-[260px]">
            <FaMagnifyingGlass size={12}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-ox-subtle" />
            <input type="text" placeholder={t('common.search_ph')}
                   value={q} onChange={(e) => setQ(e.target.value)}
                   className="w-full bg-[#25262b] border border-[#373a40] rounded-md pl-9 pr-[68px] py-2 text-[13px] font-semibold text-ox-bright placeholder:text-ox-subtle outline-none focus:border-white/40" />
            {q && (
              <button type="button" onClick={() => setQ('')} aria-label={t('common.clear_search')}
                      className="absolute right-9 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center text-ox-subtle hover:text-ox-bright hover:bg-[#2c2e33] transition-colors">
                <FaXmark size={10} />
              </button>
            )}
            <button type="button" onClick={() => setFilterOpen((o) => !o)} aria-label={t('filter.title')}
                    className={`absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
                      filterOpen || originFilter !== 'all' || sortBy !== 'category'
                        ? 'text-ox-bright bg-[#2c2e33]'
                        : 'text-ox-subtle hover:text-ox-bright hover:bg-[#25262b]'
                    }`}>
              <FaFilter size={12} />
            </button>
            {filterOpen && (
              <div className="absolute right-0 top-[calc(100%+6px)] z-20 ox-panel p-3 flex flex-col gap-3 w-[260px] animate-fade-in">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold text-ox-bright">{t('filter.title')}</span>
                  <button type="button"
                          onClick={() => { setOriginFilter('all'); setSortBy('category'); }}
                          className="text-[11px] font-bold text-ox-subtle hover:text-ox-bright transition-colors">
                    {t('common.reset')}
                  </button>
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-bold text-ox-subtle">{t('filter.origin')}</span>
                  <div className="flex gap-1.5">
                    {(['all', 'static', 'override'] as const).map((o) => (
                      <button key={o} type="button" onClick={() => setOriginFilter(o)}
                              className={`flex-1 px-2 py-1 rounded-md text-[11px] font-bold border capitalize transition-colors ${
                                originFilter === o
                                  ? 'bg-ox-bright text-ox-bg border-white'
                                  : 'bg-transparent text-ox-text border-[#373a40] hover:border-white/40'
                              }`}>
                        {o === 'override' ? t('filter.edited') : o === 'static' ? t('filter.static') : t('filter.all')}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-bold text-ox-subtle">{t('filter.sort_by')}</span>
                  <Select<typeof sortBy>
                    size="sm" className="w-full" value={sortBy} onChange={setSortBy}
                    aria-label={t('filter.sort_by')}
                    options={[
                      { value: 'category', label: t('filter.sort_category') },
                      { value: 'name', label: t('filter.sort_name') },
                      { value: 'price-asc', label: t('filter.sort_price_asc') },
                      { value: 'price-desc', label: t('filter.sort_price_desc') },
                    ]}
                  />
                </div>
                <button type="button" onClick={() => setFilterOpen(false)}
                        className="ox-btn-blue !px-3 !py-1.5 !text-[12px]">
                  {t('common.done')}
                </button>
              </div>
            )}
          </div>
          <Select
            size="md" capitalize value={category} onChange={setCategory}
            aria-label={t('filter.by_category')}
            options={[{ value: 'all', label: t('filter.all_categories') },
                      ...cats.map((c) => ({ value: c, label: c }))]}
          />
          <button type="button" onClick={() => setImportOpen(true)}
                  className="px-3 py-2 rounded-md text-[13px] font-bold border border-amber-400/60 text-amber-300 hover:bg-amber-400/10 transition-colors whitespace-nowrap">
            {t('admin.import_btn')}
          </button>
          <button type="button" onClick={() => setAddOpen(true)}
                  className="ox-btn-blue">
            {t('admin.add_btn')}
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto pr-1 -mr-1">
          <VehicleTable rows={pageRows} onEdit={setEditing} />
        </div>

        <footer className="flex items-center justify-between gap-3 pt-1 border-t border-[#2c2e33] mt-1">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}
                  className="px-3 py-1.5 rounded-md text-[12px] font-bold border border-[#373a40] text-ox-text disabled:opacity-30 hover:border-white/40 transition-colors">
            ← {t('common.previous')}
          </button>
          <div className="flex items-center gap-3 text-[12px] text-ox-subtle font-semibold">
            <span>{t('common.page_of', page, totalPages)}</span>
            <span className="flex items-center gap-1">
              {t('common.show')}
              <Select<number>
                size="xs" value={pageSize} onChange={setPageSize}
                aria-label={t('common.rows_per_page')}
                options={[
                  { value: 10, label: '10' },
                  { value: 25, label: '25' },
                  { value: 50, label: '50' },
                  { value: 100, label: '100' },
                ]}
              />
            </span>
            <span>{filtered.length} {filtered.length === 1 ? t('common.vehicle_one') : t('common.vehicle_many')}</span>
          </div>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)}
                  className="px-3 py-1.5 rounded-md text-[12px] font-bold border border-[#373a40] text-ox-text disabled:opacity-30 hover:border-white/40 transition-colors">
            {t('common.next')} →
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

