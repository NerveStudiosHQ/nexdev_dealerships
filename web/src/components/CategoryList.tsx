import { useMemo } from 'react';
import { useMenu } from '@/store/MenuContext';

const titleFor = (cat: string) =>
  cat ? cat.charAt(0).toUpperCase() + cat.slice(1) : '';

export default function CategoryList() {
  const { categories, activeCategory, setCategory, vehicles } = useMenu();

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const v of vehicles) m.set(v.category, (m.get(v.category) || 0) + 1);
    return m;
  }, [vehicles]);

  if (!categories.length) return null;

  return (
    <div className="overflow-x-auto -mx-1 px-1">
      <div className="flex gap-1.5 w-max pb-2">
        {categories.map((category) => {
          const active = category === activeCategory;
          const count = counts.get(category) || 0;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setCategory(category)}
              title={titleFor(category)}
              className={`shrink-0 px-3 py-1.5 rounded-md border whitespace-nowrap text-[12px] font-bold tracking-tight transition-colors duration-150 flex items-center gap-2 ${
                active
                  ? 'bg-ox-bright text-ox-bg border-white'
                  : 'bg-transparent text-ox-text border-white/15 hover:border-white/40 hover:text-ox-bright'
              }`}
            >
              <span>{titleFor(category)}</span>
              <span
                className={`text-[10px] font-mono font-semibold tabular-nums ${
                  active ? 'text-ox-bg/70' : 'text-ox-subtle'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
