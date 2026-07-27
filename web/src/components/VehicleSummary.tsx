/**
 * VehicleSummary - top-of-right-rail card showing the currently selected
 * vehicle's identity (brand, name, category, rating). Mirrors the same
 * data already in the store; no extra NUI calls.
 */
import { useMemo } from 'react';
import { FaCarSide } from 'react-icons/fa6';
import { useMenu } from '@/store/MenuContext';
import { useCountUp } from '@/utils/motion';
import { domainFor, nounFor } from '@/utils/vehicleType';
import { t } from '@/locale';

const overallScore = (s: { speed: number; acceleration: number; handling: number; braking: number; traction: number }) =>
  Math.round((s.speed + s.acceleration + s.handling + s.braking + s.traction) / 5);

const ratingFor = (n: number) => {
  if (n >= 85) return t('rating.exceptional');
  if (n >= 70) return t('rating.excellent');
  if (n >= 55) return t('rating.good');
  if (n >= 40) return t('rating.average');
  return t('rating.basic');
};

const capFirst = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

export default function VehicleSummary() {
  const { activeVehicle, vehicleData, vehicles } = useMenu();
  const score = useMemo(() => overallScore(vehicleData), [vehicleData]);
  const animatedScore = useCountUp(score, 700);

  const placeholderNoun = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const v of vehicles) {
      const d = domainFor(v.category);
      counts[d] = (counts[d] || 0) + 1;
    }
    const winner = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
    return nounFor((winner as any) || 'generic').toLowerCase();
  }, [vehicles]);

  if (!activeVehicle) {
    return (
      <div className="flex items-center gap-4 min-h-[62px]">
        <span className="shrink-0 w-12 h-12 rounded-[12px] flex items-center justify-center
                         bg-[#1e1f23] border border-dashed border-[#373a40] text-[#4a4d53]">
          <FaCarSide size={19} />
        </span>
        <span className="text-[14px] font-semibold text-ox-muted tracking-normal">
          {t('summary.select_prompt', placeholderNoun)}
        </span>
      </div>
    );
  }

  return (
    <div key={activeVehicle.model} className="flex items-start gap-4 min-h-[62px] animate-rise">
      <div className="flex flex-col gap-1 min-w-0 flex-1">
        <span className="text-[13px] font-semibold text-ox-dim truncate">
          {activeVehicle.brand || 'Generic'}
        </span>
        <span className="text-[25px] font-bold text-ox-bright leading-[1.1] truncate">
          {activeVehicle.name}
        </span>
        <div className="flex items-center gap-2 flex-wrap pt-1">
          <span className="ox-chip !py-[3px] !text-[11.5px] capitalize">
            {capFirst(activeVehicle.category)}
          </span>
          <span className="w-1 h-1 rounded-full bg-[#3f4248]" />
          <span className="text-[11.5px] font-mono font-semibold text-ox-muted">
            {activeVehicle.model}
          </span>
        </div>
      </div>

      {/* Overall performance score — the single number that summarises the
          five bars in the spec sheet below. */}
      <div className="shrink-0 flex flex-col items-center gap-1">
        <div className="w-[62px] h-[62px] rounded-[10px] flex flex-col items-center justify-center
                        bg-[#1e1f23] border border-[#373a40]">
          <span className="text-[24px] font-mono font-bold text-ox-bright leading-none tabular-nums">
            {animatedScore}
          </span>
          <span className="text-[10px] font-semibold text-ox-dim mt-1">
            {t('rating.label')}
          </span>
        </div>
        <span className="text-[12px] font-semibold text-ox-muted whitespace-nowrap">
          {ratingFor(score)}
        </span>
      </div>
    </div>
  );
}
