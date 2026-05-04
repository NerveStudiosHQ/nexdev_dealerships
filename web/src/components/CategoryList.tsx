import { useMemo } from 'react';
import { useMenu } from '@/store/MenuContext';

const iconFor = (cat: string) => {
  if (!cat) return 'sedans.png';
  return cat.replace(/ /g, '_').toLowerCase() + '.png';
};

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
    <div className="overflow-x-auto scrollbar-hide -mx-1 px-1">
      <div className="flex gap-2.5 w-max pb-1">
        {categories.map((category) => {
          const active = category === activeCategory;
          const count = counts.get(category) || 0;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setCategory(category)}
              title={titleFor(category)}
              className={`group shrink-0 w-[68px] h-[78px] rounded-[14px] border flex flex-col items-center justify-center gap-1.5 transition-all duration-200 ${
                active
                  ? 'bg-ox-elevated border-white/30 shadow-[0_8px_24px_-12px_rgba(255,255,255,0.18)]'
                  : 'bg-ox-card border-ox-border hover:bg-ox-elevated hover:border-ox-border-light'
              }`}
            >
              <img
                src={iconFor(category)}
                alt={category}
                className={`w-7 h-7 object-contain transition-all duration-200 ${
                  active ? 'opacity-100 scale-110' : 'opacity-60 group-hover:opacity-90'
                }`}
              />
              <span
                className={`text-[11px] font-mono font-semibold tracking-wider transition-colors ${
                  active ? 'text-ox-bright' : 'text-ox-subtle'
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
