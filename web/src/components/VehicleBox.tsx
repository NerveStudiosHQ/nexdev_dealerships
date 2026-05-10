import { forwardRef, useEffect, useState } from 'react';
import { FaCar } from 'react-icons/fa6';
import { useMenu } from '@/store/MenuContext';
import type { Vehicle } from '@/types';

const REMOTE = (model: string) =>
  `https://raw.githubusercontent.com/MericcaN41/gta5carimages/main/images/${model}.png`;
// Bundled per-category fallbacks — every category PNG exists in /web/build/.
const CATEGORY_IMG = (category?: string | null) =>
  category ? `${category}.png` : 'error.png';
// Final emergency fallback if even the category PNG is missing.
const ERROR_IMG = 'error.png';

interface Props {
  vehicle: Vehicle;
}

const formatPrice = (n: number) =>
  n.toLocaleString('en-US', { maximumFractionDigits: 0 });

const tierFor = (price: number) => {
  if (price >= 1_000_000) return 'Exotic';
  if (price >=   250_000) return 'Premium';
  if (price >=    75_000) return 'Standard';
  return 'Budget';
};

const VehicleBox = forwardRef<HTMLButtonElement, Props>(function VehicleBox({ vehicle }, ref) {
  const { activeVehicle, setVehicle } = useMenu();
  const isActive = activeVehicle?.model === vehicle.model;

  const [src, setSrc] = useState<string>(() => REMOTE(vehicle.model));
  const [loaded, setLoaded] = useState(false);
  // Stage 0 = remote CDN, 1 = local category PNG, 2 = generic error PNG.
  const [stage, setStage] = useState<0 | 1 | 2>(0);

  // Reset to the remote URL whenever the card's vehicle changes.
  useEffect(() => {
    setSrc(REMOTE(vehicle.model));
    setLoaded(false);
    setStage(0);
  }, [vehicle.model]);

  // Hard timeout - if the remote takes too long, fall back. Many model PNGs
  // simply do not exist on the CDN, and an unresolved <img> request can hang
  // for 30+ seconds in CEF before triggering onError.
  useEffect(() => {
    if (loaded || stage > 0) return;
    const t = window.setTimeout(() => {
      if (!loaded) {
        setSrc(CATEGORY_IMG(vehicle.category));
        setStage(1);
      }
    }, 4500);
    return () => window.clearTimeout(t);
  }, [src, loaded, stage, vehicle.category]);

  const onError = () => {
    if (stage === 0) {
      setSrc(CATEGORY_IMG(vehicle.category));
      setStage(1);
    } else if (stage === 1) {
      setSrc(ERROR_IMG);
      setStage(2);
    }
  };

  const onLoad = () => {
    setLoaded(true);
  };

  return (
    <button
      ref={ref}
      type="button"
      onClick={() => setVehicle(vehicle)}
      className={`ox-card relative overflow-hidden flex-shrink-0 h-[136px] w-full grid grid-cols-[minmax(0,1fr)_120px] gap-3 px-4 py-3 text-left ${
        isActive ? 'is-active' : ''
      }`}
    >
      {isActive && (
        <span
          aria-hidden
          className="pointer-events-none absolute -right-12 top-1/2 -translate-y-1/2 w-56 h-56 rounded-full opacity-50"
          style={{ background: 'rgba(255,255,255,0.16)', filter: 'blur(72px)' }}
        />
      )}

      {/* ─── LEFT COLUMN: text content, three balanced rows ─── */}
      <div className="z-10 min-w-0 grid grid-rows-[auto_1fr_auto] h-full">
        {/* HEADER: brand chip on the left, tier mono on the right */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <span className="ox-chip truncate max-w-[70%]">
            {vehicle.brand || 'Generic'}
          </span>
          <span className="text-[12px] font-mono font-semibold text-ox-text whitespace-nowrap">
            {tierFor(vehicle.price)}
          </span>
        </div>

        {/* BODY: name + spawn id, vertically centered in remaining space */}
        <div className="flex flex-col justify-center gap-1 min-w-0 py-1">
          <span className="text-[18px] font-bold text-ox-bright leading-[1.1] truncate">
            {vehicle.name}
          </span>
          <span className="text-[13px] font-mono font-medium text-ox-subtle tracking-normal truncate flex items-center gap-1">
            <span className="opacity-70">id</span>
            <span>{vehicle.model}</span>
          </span>
        </div>

        {/* FOOTER: price on the left, active indicator on the right */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <span className="text-[19px] font-mono font-bold text-ox-bright leading-none whitespace-nowrap tracking-tight">
            ${formatPrice(vehicle.price)}
          </span>
          {isActive && (
            <span className="ox-chip-bright animate-fade-in whitespace-nowrap">
              Selected
            </span>
          )}
        </div>
      </div>

      {/* ─── RIGHT COLUMN: fixed image plate, perfectly centered ─── */}
      <div className="z-10 self-center w-[120px] h-[88px] rounded-[10px] flex items-center justify-center relative overflow-hidden border border-white/[0.04]"
           style={{
             background:
               'radial-gradient(80% 75% at 50% 50%, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0) 100%)',
           }}
      >
        {!loaded && (
          <span
            className="absolute inset-0 flex items-center justify-center animate-pulse"
            style={{ background: 'rgba(255,255,255,0.025)' }}
          >
            <FaCar size={22} className="text-white/20" />
          </span>
        )}
        <img
          src={src}
          onLoad={onLoad}
          onError={onError}
          alt={vehicle.name}
          decoding="async"
          referrerPolicy="no-referrer"
          className={`relative max-h-[80px] max-w-[112px] object-contain transition-all duration-300 ${
            loaded ? 'opacity-100' : 'opacity-0'
          } ${isActive ? 'scale-105' : 'scale-100'}`}
          style={{ filter: 'drop-shadow(0 8px 16px rgba(0,0,0,0.6))' }}
        />
      </div>
    </button>
  );
});

export default VehicleBox;
