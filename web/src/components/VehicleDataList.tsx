import { useMenu } from '@/store/MenuContext';
import { t } from '@/locale';
import type { VehicleStats } from '@/types';

const STAT_KEYS: { key: keyof VehicleStats; localeKey: string }[] = [
  { key: 'speed',        localeKey: 'speed' },
  { key: 'acceleration', localeKey: 'acceleration' },
  { key: 'handling',     localeKey: 'handling' },
  { key: 'braking',      localeKey: 'braking' },
  { key: 'traction',     localeKey: 'traction' },
];

const tierFor = (n: number) => {
  if (n >= 85) return { label: 'S', color: '#fafafa' };
  if (n >= 70) return { label: 'A', color: '#e4e4e7' };
  if (n >= 55) return { label: 'B', color: '#a1a1aa' };
  if (n >= 40) return { label: 'C', color: '#71717a' };
  return            { label: 'D', color: '#52525b' };
};

/**
 * Performance spec sheet for the selected vehicle. Reads `vehicleData` from
 * the store — already fetched on every selection change — so rendering it
 * costs no additional NUI round-trips.
 */
export default function VehicleDataList() {
  const { vehicleData } = useMenu();

  return (
    <div className="ox-card-static overflow-hidden">
      {STAT_KEYS.map(({ key, localeKey }, i) => {
        const value = Math.max(0, Math.min(100, vehicleData[key] ?? 0));
        const tier = tierFor(value);
        return (
          <div
            key={key}
            className={`flex flex-col gap-1.5 px-4 py-2.5 ${i > 0 ? 'border-t border-[#2c2e33]' : ''}`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-[22px] h-[22px] rounded-[5px] flex items-center justify-center
                             text-[12px] font-extrabold leading-none shrink-0"
                  style={{ background: tier.color, color: '#09090b' }}
                >
                  {tier.label}
                </span>
                <span className="text-[14px] font-semibold text-ox-text truncate">
                  {t(`stats.${localeKey}`)}
                </span>
              </div>
              <span className="text-[15px] font-mono font-bold text-ox-bright tabular-nums whitespace-nowrap">
                {value}
                <span className="text-ox-dim text-[12px] font-medium">/100</span>
              </span>
            </div>

            <div className="ox-stat-bar">
              <div className="ox-stat-bar-fill" style={{ width: `${value}%` }} />
              {/* tick markers at 25/50/75 */}
              <span className="absolute top-0 bottom-0 left-1/4 w-px bg-[#141517]" />
              <span className="absolute top-0 bottom-0 left-1/2 w-px bg-[#141517]" />
              <span className="absolute top-0 bottom-0 left-3/4 w-px bg-[#141517]" />
            </div>
          </div>
        );
      })}
    </div>
  );
}
