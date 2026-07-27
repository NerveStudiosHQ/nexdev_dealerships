import { useMemo } from 'react';
import { FaMagnifyingGlass, FaXmark } from 'react-icons/fa6';
import { useMenu } from '@/store/MenuContext';
import { t } from '@/locale';

interface Props { placeholder: string }

export default function SearchInput({ placeholder }: Props) {
  const { searchTerm, setSearchTerm, vehicles, activeCategory } = useMenu();

  const matches = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return null;
    return vehicles.filter(
      (v) =>
        v.category === activeCategory &&
        (v.name || '').toLowerCase().includes(term)
    ).length;
  }, [vehicles, activeCategory, searchTerm]);

  return (
    <div className="relative">
      <input
        type="text"
        className="ox-input !pr-[104px]"
        placeholder={placeholder}
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
      />
      <FaMagnifyingGlass
        size={13}
        className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-ox-dim"
      />

      <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-2">
        {matches !== null && (
          <span className={`text-[12px] font-mono font-bold tabular-nums px-2 py-0.5 rounded-full border whitespace-nowrap ${
            matches > 0
              ? 'text-ox-bright border-[#373a40] bg-[#25262b]'
              : 'text-amber-300 border-amber-400/35 bg-amber-500/10'
          }`}>
            {matches} {matches === 1 ? t('header.hit_one') : t('header.hit_many')}
          </span>
        )}
        {searchTerm.length > 0 && (
          <button
            type="button"
            onClick={() => setSearchTerm('')}
            aria-label={t('common.clear_search')}
            className="w-6 h-6 rounded-md flex items-center justify-center text-ox-dim
                       hover:text-ox-bright hover:bg-[#2c2e33] transition-colors"
          >
            <FaXmark size={11} />
          </button>
        )}
      </div>
    </div>
  );
}
