/**
 * VehicleSummary - top-of-right-rail card showing the currently selected
 * vehicle's identity (brand, name, category, rating). Mirrors the same
 * data already in the store; no extra NUI calls.
 */
import { useMemo } from 'react';
import { motion } from 'framer-motion';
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
      <div className="flex items-center justify-center min-h-[80px]">
        <span className="text-[14px] font-semibold text-ox-text tracking-normal">
          {t('summary.select_prompt', placeholderNoun)}
        </span>
      </div>
    );
  }

  return (
    <motion.div
      key={activeVehicle.model}
      className="flex flex-col gap-1 min-w-0"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
    >
      <span className="text-[12px] font-mono font-semibold text-ox-subtle tracking-normal uppercase">
        {activeVehicle.brand || 'Generic'}
      </span>
      <span className="text-[24px] font-bold text-ox-bright leading-tight truncate">
        {activeVehicle.name}
      </span>
      <span className="text-[12px] font-mono font-medium text-ox-text tracking-normal">
        {capFirst(activeVehicle.category)}
        <span className="text-ox-subtle"> · </span>
        {t('rating.label')} <span className="text-ox-bright font-bold tabular-nums">{animatedScore}</span>
        <span className="text-ox-subtle"> · {ratingFor(score)}</span>
      </span>
    </motion.div>
  );
}
