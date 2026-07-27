import { FaCarSide } from 'react-icons/fa6';
import { useMenu } from '@/store/MenuContext';
import { domainFor, pluralFor } from '@/utils/vehicleType';

interface Props {
  title: string;
  subtitle: string;
}

const capFirst = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

export default function HeaderText({ title, subtitle }: Props) {
  const { vehicles, activeCategory } = useMenu();
  const inCategory = activeCategory
    ? vehicles.filter((v) => v.category === activeCategory).length
    : 0;

  // Price band of the whole lot — a cheap, always-true fact that gives the
  // masthead a second line of substance instead of dead space.
  const prices = vehicles.map((v) => v.price || 0).filter((n) => n > 0);
  const cheapest = prices.length ? Math.min(...prices) : 0;

  return (
    <header className="flex items-start gap-4">
      {/* Brand mark */}
      <span className="shrink-0 mt-0.5 w-12 h-12 rounded-[10px] flex items-center justify-center
                       bg-[#25262b] border border-[#373a40] text-ox-bright">
        <FaCarSide size={20} />
      </span>

      <div className="ox-titles flex-1">
        <h1 className="ox-title !text-[26px]">{title}</h1>
        <span className="ox-subtitle max-w-[42ch]">{subtitle}</span>

        {/* Meta strip — active category, its size, and the entry price. */}
        <div className="flex items-center gap-2.5 flex-wrap pt-1.5">
          {activeCategory && (
            <span className="ox-chip !py-[3px] !text-[11.5px] gap-1.5">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-ox-bright" />
              {capFirst(activeCategory)}
              <span className="font-mono text-ox-muted tabular-nums">{inCategory}</span>
            </span>
          )}
          {cheapest > 0 && (
            <>
              <span className="w-1 h-1 rounded-full bg-[#3f4248]" />
              <span className="text-[11.5px] font-mono font-semibold text-ox-dim tabular-nums whitespace-nowrap">
                ${cheapest.toLocaleString('en-US')}+
              </span>
            </>
          )}
          <span className="w-1 h-1 rounded-full bg-[#3f4248]" />
          <span className="text-[11.5px] font-mono font-semibold text-ox-dim tabular-nums whitespace-nowrap">
            {vehicles.length} {pluralFor(domainFor(activeCategory))}
          </span>
        </div>
      </div>
    </header>
  );
}
