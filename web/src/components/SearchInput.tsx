import { useMemo } from 'react';
import { useMenu } from '@/store/MenuContext';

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
      <svg
        className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
      >
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M5.85 0.04C3.86.3 2.07 1.41 1.01 3.06.2 4.32-.14 5.83.06 7.29c.29 2.14 1.68 4 3.72 4.98 1.47.71 3.33.84 4.93.35.55-.17 1.16-.45 1.56-.7l.18-.13.18.21c.2.21 1.06 1.05 2.09 2.08 1.03 1.04 1.94 1.95 2.03 2.04.47.47 1.18.38 1.46-.18.08-.15.09-.2.07-.4-.01-.17-.04-.27-.1-.36-.04-.07-.88-.94-1.87-1.93s-1.89-1.9-2-2l.19-.27c.73-.91 1.18-2 1.34-3.2.05-.39.02-1.44-.05-1.79C13.04 1.96 10.55-.07 7.4.03c-.39 0-1.16.01-1.55.01ZM7.53 1.76c1.03.17 1.92.63 2.67 1.36 1.73 1.69 1.9 4.34.4 6.24-.72.91-1.73 1.52-2.93 1.77-.29.06-.43.08-1 .08-.7 0-1.02-.05-1.56-.22-1.61-.53-2.85-1.85-3.23-3.44-.34-1.39-.01-2.87.89-4 .33-.42.9-.91 1.38-1.18.61-.36 1.31-.58 2.04-.65.32-.03.99-.01 1.34.04Z"
          fill="#a1a1aa"
        />
      </svg>

      {matches !== null && (
        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[12px] font-mono font-medium text-ox-subtle pointer-events-none">
          {matches} hit{matches === 1 ? '' : 's'}
        </span>
      )}
    </div>
  );
}
