import { useMemo } from 'react';
import { useMenu } from '@/store/MenuContext';
import { domainFor, pluralFor } from '@/utils/vehicleType';

interface Props {
  title: string;
  subtitle: string;
}

export default function HeaderText({ title, subtitle }: Props) {
  const { vehicles, activeCategory } = useMenu();
  const total = vehicles.length;
  const inCategory = activeCategory
    ? vehicles.filter((v) => v.category === activeCategory).length
    : 0;

  // Pick the dominant domain across all vehicles in the dealership so the
  // header reads "BOATS AVAILABLE" at a marina and "AIRCRAFT AVAILABLE" at
  // an airfield rather than always saying "VEHICLES".
  const headerNoun = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const v of vehicles) {
      const d = domainFor(v.category);
      counts[d] = (counts[d] || 0) + 1;
    }
    const winner = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
    return pluralFor((winner as any) || 'generic').toUpperCase();
  }, [vehicles]);

  return (
    <header className="flex flex-col gap-3">
      <span className="text-[12px] font-mono font-medium text-ox-subtle tracking-[0.14em]">
        {String(total).padStart(3, '0')} {headerNoun} AVAILABLE
      </span>

      <div className="flex flex-col gap-2">
        <h1 className="text-[42px] leading-[1] font-bold tracking-tight text-ox-bright">
          {title}
        </h1>
        <p className="text-[15px] font-normal text-ox-text leading-snug max-w-[34ch]">
          {subtitle}
        </p>
      </div>

      {activeCategory && (
        <div className="flex items-center gap-2 pt-1">
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-ox-bright" />
          <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-ox-text">
            {activeCategory}
          </span>
          <span className="text-[12px] font-mono font-medium text-ox-subtle">
            · {inCategory} model{inCategory === 1 ? '' : 's'}
          </span>
        </div>
      )}
    </header>
  );
}
