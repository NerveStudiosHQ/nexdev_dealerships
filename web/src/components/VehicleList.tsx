import { useEffect, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import { useMenu } from '@/store/MenuContext';
import { staggerContainer } from '@/utils/motion';
import VehicleBox from './VehicleBox';

export default function VehicleList() {
  const { vehicles, activeCategory, activeVehicle, searchTerm } = useMenu();

  const visible = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return vehicles
      .filter((v) => v.category === activeCategory)
      .filter((v) => !term || (v.name || '').toLowerCase().includes(term))
      .sort((a, b) => (a.price || 0) - (b.price || 0));
  }, [vehicles, activeCategory, searchTerm]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  // Skip the first activeVehicle effect so opening the menu doesn't yank the
  // list down to whatever the default selection happens to be.
  const skipInitialScroll = useRef(true);
  // Track the category so we can tell a user "click a car" apart from a
  // "switch category" — the latter must NOT chase the default selection.
  const prevCategory = useRef(activeCategory);

  // Scroll the active card into view whenever the user picks a new one — but
  // when the category changes, start at the top instead. The default selection
  // for a category (first by name) usually sits mid-way down the price-sorted
  // list, so scrolling to it made the whole list jump down on every toggle.
  useEffect(() => {
    if (!activeVehicle) return;
    if (prevCategory.current !== activeCategory) {
      prevCategory.current = activeCategory;
      skipInitialScroll.current = false;
      containerRef.current?.scrollTo({ top: 0 });
      return;
    }
    if (skipInitialScroll.current) {
      skipInitialScroll.current = false;
      return;
    }
    const node = itemRefs.current.get(activeVehicle.model);
    if (node) {
      node.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [activeVehicle, activeCategory]);

  if (!visible.length) {
    return (
      <div className="ox-panel h-full flex flex-col items-center justify-center gap-2 text-center px-6">
        <span className="text-[16px] font-bold text-ox-bright">Nothing here</span>
        <span className="text-[12px] font-medium text-ox-subtle max-w-[30ch] leading-snug">
          Try clearing the search or pick a different category from the row above.
        </span>
      </div>
    );
  }

  return (
    <motion.div
      // Re-key on category so the staggered entrance replays each time the
      // player switches categories (typing in search just filters in place).
      key={activeCategory}
      ref={containerRef}
      className="h-full overflow-y-auto pr-2 -mr-2 flex flex-col gap-3"
      variants={staggerContainer(0.04, 0.02)}
      initial="hidden"
      animate="show"
    >
      {visible.map((v) => (
        <VehicleBox
          key={v.model}
          vehicle={v}
          ref={(el) => {
            if (el) itemRefs.current.set(v.model, el);
            else itemRefs.current.delete(v.model);
          }}
        />
      ))}
    </motion.div>
  );
}
