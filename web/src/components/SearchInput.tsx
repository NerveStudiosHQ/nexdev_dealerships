import { useMemo } from 'react';
import { FaMagnifyingGlass } from 'react-icons/fa6';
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
        className="ox-input"
        placeholder={placeholder}
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
      />
      <FaMagnifyingGlass size={12}
        className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-ox-subtle" />

      {matches !== null && (
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[13px] font-mono font-semibold text-ox-bright pointer-events-none">
          {matches} {matches === 1 ? t('header.hit_one') : t('header.hit_many')}
        </span>
      )}
    </div>
  );
}
