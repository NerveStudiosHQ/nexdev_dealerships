/**
 * VehiclesView — the vehicle-catalog admin (was AdminPanel before the
 * landing-screen split). Keeps a back arrow that returns to the landing
 * screen instead of closing the menu.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { FaArrowLeft, FaFileImport, FaFilter, FaMagnifyingGlass, FaXmark } from 'react-icons/fa6';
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
      <div className="ox-panel ox-window h-full flex flex-col">
        {/* 1fr/auto/1fr grid rather than justify-between: the back button and
            the close button are different widths, so space-between would push
            the "centred" title off-centre by the difference. */}
        <header className="ox-head shrink-0 grid grid-cols-[1fr_auto_1fr] items-center gap-5 px-7 py-4">
          <button type="button" onClick={onBack} className="ox-btn-slim justify-self-start">
            <FaArrowLeft size={12} /> {t('common.back')}
          </button>
          <div className="ox-titles items-center text-center">
            <h1 className="ox-title">{t('admin.title')}</h1>
            <span className="ox-subtitle">{t('admin.subtitle')}</span>
          </div>
          <button type="button" onClick={closeAdmin} aria-label={t('common.close')}
                  className="ox-icon-btn ox-icon-btn-danger justify-self-end">
            <FaXmark size={15} />
          </button>
        </header>

        <div className="ox-body ox-stack flex-1 min-h-0 gap-3.5 px-7 py-5 overflow-hidden">
          <div className="ox-well flex items-center gap-2.5 flex-wrap px-3 py-3">
            <div className="relative flex-1 min-w-[280px]">
              <FaMagnifyingGlass size={12}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-ox-dim" />
              <input type="text" placeholder={t('common.search_ph')}
                     value={q} onChange={(e) => setQ(e.target.value)}
                     className="ox-input-slim !pl-9 !pr-[70px]" />
              {q && (
                <button type="button" onClick={() => setQ('')} aria-label={t('common.clear_search')}
                        className="absolute right-10 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md flex items-center justify-center text-ox-dim hover:text-ox-bright hover:bg-[#2c2e33] transition-colors">
                  <FaXmark size={10} />
                </button>
              )}
              <button type="button" onClick={() => setFilterOpen((o) => !o)} aria-label={t('filter.title')}
                      className={`absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
                        filterOpen || originFilter !== 'all' || sortBy !== 'category'
                          ? 'text-accent-fg bg-ox-bright'
                          : 'text-ox-dim hover:text-ox-bright hover:bg-[#2c2e33]'
                      }`}>
                <FaFilter size={12} />
              </button>
              {filterOpen && (
                <div className="absolute right-0 top-[calc(100%+8px)] z-20 ox-panel ox-window flex flex-col w-[280px] animate-fade-in">
                  <div className="ox-head flex items-center justify-between px-4 py-2.5">
                    <span className="text-[13px] font-bold text-ox-bright">{t('filter.title')}</span>
                    <button type="button"
                            onClick={() => { setOriginFilter('all'); setSortBy('category'); }}
                            className="text-[12px] font-bold text-ox-dim hover:text-ox-bright transition-colors">
                      {t('common.reset')}
                    </button>
                  </div>
                  <div className="ox-body ox-stack gap-3.5 px-4 py-4">
                    <div className="flex flex-col gap-2">
                      <span className="ox-label">{t('filter.origin')}</span>
                      <div className="ox-seg w-full">
                        {(['all', 'static', 'override'] as const).map((o) => (
                          <button key={o} type="button" onClick={() => setOriginFilter(o)}
                                  className={`ox-seg-btn flex-1 capitalize ${originFilter === o ? 'is-active' : ''}`}>
                            {o === 'override' ? t('filter.edited') : o === 'static' ? t('filter.static') : t('filter.all')}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-col gap-2">
                      <span className="ox-label">{t('filter.sort_by')}</span>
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
                    <button type="button" onClick={() => setFilterOpen(false)} className="ox-btn-blue !h-9 !text-[13px]">
                      {t('common.done')}
                    </button>
                  </div>
                </div>
              )}
            </div>
            <Select
              size="md" capitalize value={category} onChange={setCategory}
              aria-label={t('filter.by_category')}
              options={[{ value: 'all', label: t('filter.all_categories') },
                        ...cats.map((c) => ({ value: c, label: c }))]}
            />
            <span className="ox-divider-v my-1" />
            <button type="button" onClick={() => setImportOpen(true)}
                    className="ox-btn-slim !border-amber-400/50 !text-amber-300 hover:!border-amber-400/80 hover:!text-amber-200">
              <FaFileImport size={11} /> {t('admin.import_btn')}
            </button>
            {/* The locale string already carries its own "+", so no icon here. */}
            <button type="button" onClick={() => setAddOpen(true)} className="ox-btn-blue !h-9 !px-4 !text-[13px]">
              {t('admin.add_btn')}
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto pr-1 -mr-1">
            <VehicleTable rows={pageRows} onEdit={setEditing} />
          </div>
        </div>

        <footer className="ox-foot shrink-0 flex items-center justify-between gap-3 px-7 py-3.5">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}
                  className="ox-btn-slim">
            ← {t('common.previous')}
          </button>
          <div className="flex items-center gap-3 text-[13px] text-ox-muted font-semibold">
            <span className="tabular-nums">{t('common.page_of', page, totalPages)}</span>
            <span className="ox-divider-v h-4" />
            <span className="flex items-center gap-1.5">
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
            <span className="ox-divider-v h-4" />
            <span className="tabular-nums">{filtered.length} {filtered.length === 1 ? t('common.vehicle_one') : t('common.vehicle_many')}</span>
          </div>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)}
                  className="ox-btn-slim">
            {t('common.next')} →
          </button>
        </footer>
      </div>

      <>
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
      </>
    </Ctx.Provider>
  );
}

