/**
 * VehicleSummary - top-of-right-rail card showing the currently selected
 * vehicle's identity (brand, name, category, monogram). Mirrors the same
 * data already in the store; no extra NUI calls.
 */
import { useMemo } from 'react';
import { useMenu } from '@/store/MenuContext';
import { domainFor, nounFor } from '@/utils/vehicleType';

const overallScore = (s: { speed: number; acceleration: number; handling: number; braking: number; traction: number }) =>
  Math.round((s.speed + s.acceleration + s.handling + s.braking + s.traction) / 5);

const ratingFor = (n: number) => {
  if (n >= 85) return 'Exceptional';
  if (n >= 70) return 'Excellent';
  if (n >= 55) return 'Good';
  if (n >= 40) return 'Average';
  return 'Basic';
};

export default function VehicleSummary() {
  const { activeVehicle, vehicleData, vehicles } = useMenu();
  const score = useMemo(() => overallScore(vehicleData), [vehicleData]);

  // Pick the dominant domain across the dealership for the placeholder noun.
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
      <div className="flex items-center justify-center min-h-[120px]">
        <span className="text-[16px] font-semibold text-ox-text tracking-normal">
          Select a {placeholderNoun} to view details
        </span>
      </div>
    );
  }

  const monogram = (activeVehicle.brand || activeVehicle.name || '?')
    .trim()
    .charAt(0)
    .toUpperCase();

  return (
    <div className="flex items-center gap-4 relative overflow-hidden">
      <span
        aria-hidden
        className="pointer-events-none absolute -right-10 -top-10 w-40 h-40 rounded-full opacity-30"
        style={{ background: 'rgba(255,255,255,0.18)', filter: 'blur(60px)' }}
      />

      <div className="w-[68px] h-[68px] rounded-[14px] bg-ox-bright text-ox-bg flex items-center justify-center shrink-0">
        <span className="text-[30px] font-extrabold leading-none">{monogram}</span>
      </div>

      <div className="flex-1 min-w-0 flex flex-col gap-1.5">
        <span className="text-[14px] font-mono font-semibold text-ox-subtle tracking-normal">
          {activeVehicle.brand || 'Generic'}
        </span>
        <span className="text-[26px] font-bold text-ox-bright leading-none truncate">
          {activeVehicle.name}
        </span>
        <div className="flex items-center gap-2 pt-1 flex-wrap">
          <span className="ox-chip">{activeVehicle.category.charAt(0).toUpperCase() + activeVehicle.category.slice(1)}</span>
          <span className="text-[14px] font-mono font-medium text-ox-text">
            Rating <span className="text-ox-bright font-bold">{score}</span>
            <span className="text-ox-subtle"> · {ratingFor(score)}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
