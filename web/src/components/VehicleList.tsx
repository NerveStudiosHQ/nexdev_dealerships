import { useCallback, useEffect, useMemo, useRef } from 'react';
import { FaCarBurst } from 'react-icons/fa6';
import { useMenu } from '@/store/MenuContext';
import { t } from '@/locale';
import VehicleBox from './VehicleBox';

export default function VehicleList() {
  const { vehicles, activeCategory, activeVehicle, searchTerm, setVehicle, buildInfo } = useMenu();

  const visible = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return vehicles
      .filter((v) => v.category === activeCategory)
      .filter((v) => !term || (v.name || '').toLowerCase().includes(term))
      .sort((a, b) => (a.price || 0) - (b.price || 0));
  }, [vehicles, activeCategory, searchTerm]);

  // Build gating is identical for every card, so resolve it once here rather
  // than making 150 cards each read it out of context.
  const gbOn    = buildInfo?.enabled !== false;
  const enforce = gbOn && buildInfo?.mode === 'block';
  const badges  = gbOn && (buildInfo?.showBadge ?? true);

  // Stable identity so the memoised cards don't re-render on every commit.
  const onSelect = useCallback((v: typeof vehicles[number]) => setVehicle(v), [setVehicle]);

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
      <div className="h-full flex items-center justify-center">
        <div className="ox-empty w-full">
          <span className="ox-empty-icon"><FaCarBurst size={20} /></span>
          <span className="ox-empty-title">{t('list.empty_title')}</span>
          <span className="ox-empty-desc">{t('list.empty_desc')}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      // Re-key on category so the entrance animation replays each time the
      // player switches categories (typing in search just filters in place).
      key={activeCategory}
      ref={containerRef}
      className="ox-stack h-full overflow-y-auto pr-2.5 -mr-2.5 gap-2.5"
    >
      {visible.map((v, i) => {
        const unsupported = v.supported === false;
        return (
          <VehicleBox
            key={v.model}
            vehicle={v}
            index={i}
            isActive={activeVehicle?.model === v.model}
            unsupported={unsupported}
            blocked={unsupported && enforce}
            showBadge={badges && (v.minBuild ?? 0) > 0}
            minBuild={v.minBuild ?? 0}
            onSelect={onSelect}
            ref={(el) => {
              if (el) itemRefs.current.set(v.model, el);
              else itemRefs.current.delete(v.model);
            }}
          />
        );
      })}
    </div>
  );
}
