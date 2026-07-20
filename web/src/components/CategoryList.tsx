import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { useMenu } from '@/store/MenuContext';
import { staggerContainer } from '@/utils/motion';

const titleFor = (cat: string) =>
  cat ? cat.charAt(0).toUpperCase() + cat.slice(1) : '';

const chipIn = {
  hidden: { opacity: 0, y: 8, scale: 0.96 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.28, ease: [0.16, 1, 0.3, 1] as const } },
};

export default function CategoryList() {
  const { categories, activeCategory, setCategory, vehicles } = useMenu();

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const v of vehicles) m.set(v.category, (m.get(v.category) || 0) + 1);
    return m;
  }, [vehicles]);

  if (!categories.length) return null;

  return (
    <div className="px-0.5">
      {/* Wrap to multiple rows so every category stays visible/clickable —
          a single horizontal-scroll row hid the ones past the panel edge. */}
      <motion.div
        key={categories.join('|')}
        className="flex flex-wrap gap-1.5"
        variants={staggerContainer(0.03, 0.02)}
        initial="hidden"
        animate="show"
      >
        {categories.map((category) => {
          const active = category === activeCategory;
          const count = counts.get(category) || 0;
          return (
            <motion.button
              key={category}
              type="button"
              variants={chipIn}
              whileTap={{ scale: 0.94 }}
              onClick={() => setCategory(category)}
              title={titleFor(category)}
              className={`relative shrink-0 px-3 py-1.5 rounded-md border whitespace-nowrap text-[12px] font-bold tracking-tight transition-all duration-150 flex items-center gap-2 ${
                active
                  ? 'bg-ox-bright text-accent-fg border-white'
                  : 'bg-transparent text-ox-text border-[#373a40] hover:border-white/40 hover:text-ox-bright'
              }`}
            >
              <span>{titleFor(category)}</span>
              <span
                className={`text-[10px] font-mono font-semibold tabular-nums ${
                  active ? 'text-accent-fg/70' : 'text-ox-subtle'
                }`}
              >
                {count}
              </span>
            </motion.button>
          );
        })}
      </motion.div>
    </div>
  );
}
