import { useMenu } from '@/store/MenuContext';
import { t } from '@/locale';
import type { VehicleStats } from '@/types';

const STAT_KEYS: { key: keyof VehicleStats; localeKey: string; suffix?: string }[] = [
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

export default function VehicleDataList() {
  const { vehicleData } = useMenu();
  return (
    <div className="ox-panel p-5 flex flex-col gap-4">
      {STAT_KEYS.map(({ key, localeKey }) => {
        const value = Math.max(0, Math.min(100, vehicleData[key] ?? 0));
        const tier = tierFor(value);
        return (
          <div key={key} className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-[22px] h-[22px] rounded-md flex items-center justify-center text-[12px] font-extrabold leading-none"
                  style={{ background: tier.color, color: '#09090b' }}
                >
                  {tier.label}
                </span>
                <span className="text-[15px] font-semibold text-ox-bright">
                  {t(`stats.${localeKey}`)}
                </span>
              </div>
              <span className="text-[16px] font-mono font-semibold text-ox-bright tabular-nums">
                {value}
                <span className="text-ox-subtle text-[13px] font-medium">/100</span>
              </span>
            </div>

            <div className="ox-stat-bar">
              <div
                className="ox-stat-bar-fill"
                style={{ width: `${value}%` }}
              />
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
