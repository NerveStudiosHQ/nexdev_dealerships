import { useMemo } from 'react';
import { useMenu } from '@/store/MenuContext';
import { staggerDelay } from '@/utils/motion';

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
    // Recessed tray: the chips sit inside a well so the row reads as one
    // control instead of loose buttons scattered under the search box.
    <div className="ox-well p-2 max-h-[132px] overflow-y-auto">
      {/* Wrap to multiple rows so every category stays visible/clickable —
          a single horizontal-scroll row hid the ones past the panel edge. */}
      <div key={categories.join('|')} className="flex flex-wrap gap-1.5">
        {categories.map((category, i) => {
          const active = category === activeCategory;
          const count = counts.get(category) || 0;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setCategory(category)}
              title={titleFor(category)}
              style={{ animationDelay: staggerDelay(i) }}
              className={`ox-toggle ox-toggle-sm animate-rise active:scale-95 ${active ? 'is-active' : ''}`}
            >
              <span>{titleFor(category)}</span>
              <span
                className={`text-[11px] font-mono font-bold tabular-nums px-1.5 py-px rounded-full ${
                  active
                    ? 'bg-black/20 text-accent-fg'
                    : 'bg-[#1a1b1e] text-ox-dim border border-[#2c2e33]'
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
