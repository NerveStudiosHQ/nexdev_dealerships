import { forwardRef, useEffect, useState } from 'react';
import { useMenu } from '@/store/MenuContext';
import type { Vehicle } from '@/types';

const REMOTE = (model: string) =>
  `https://raw.githubusercontent.com/MericcaN41/gta5carimages/main/images/${model}.png`;
// Bundled emergency fallback - guaranteed to exist in /web/build/.
const ERROR_IMG = 'error.png';

interface Props {
  vehicle: Vehicle;
}

const formatPrice = (n: number) =>
  n.toLocaleString('en-US', { maximumFractionDigits: 0 });

const tierFor = (price: number) => {
  if (price >= 1_000_000) return 'EXOTIC';
  if (price >=   250_000) return 'PREMIUM';
  if (price >=    75_000) return 'STANDARD';
  return 'BUDGET';
};

const VehicleBox = forwardRef<HTMLButtonElement, Props>(function VehicleBox({ vehicle }, ref) {
  const { activeVehicle, setVehicle } = useMenu();
  const isActive = activeVehicle?.model === vehicle.model;

  const [src, setSrc] = useState<string>(() => REMOTE(vehicle.model));
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  // Reset to the remote URL whenever the card's vehicle changes.
  useEffect(() => {
    setSrc(REMOTE(vehicle.model));
    setLoaded(false);
    setErrored(false);
  }, [vehicle.model]);

  // Hard timeout - if the remote takes too long, fall back. Many model PNGs
  // simply do not exist on the CDN, and an unresolved <img> request can hang
  // for 30+ seconds in CEF before triggering onError.
  useEffect(() => {
    if (loaded || errored) return;
    const t = window.setTimeout(() => {
      if (!loaded) {
        setSrc(ERROR_IMG);
        setErrored(true);
      }
    }, 6000);
    return () => window.clearTimeout(t);
  }, [src, loaded, errored]);

  const onError = () => {
    if (src === ERROR_IMG) return;
    setSrc(ERROR_IMG);
    setErrored(true);
  };

  const onLoad = () => {
    setLoaded(true);
  };

  return (
    <button
      ref={ref}
      type="button"
      onClick={() => setVehicle(vehicle)}
      className={`ox-card relative overflow-hidden flex-shrink-0 h-[148px] w-full grid grid-cols-[minmax(0,1fr)_168px] gap-5 px-5 py-4 text-left ${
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
        <div className="flex items-center justify-between gap-3 min-w-0">
          <span className="ox-chip truncate max-w-[70%]">
            {vehicle.brand || 'Generic'}
          </span>
          <span className="text-[10px] font-mono font-semibold text-ox-subtle tracking-[0.16em] whitespace-nowrap">
            {tierFor(vehicle.price)}
          </span>
        </div>

        {/* BODY: name + spawn id, vertically centered in remaining space */}
        <div className="flex flex-col justify-center gap-1 min-w-0 py-1.5">
          <span className="text-[20px] font-bold text-ox-bright leading-[1.1] truncate">
            {vehicle.name}
          </span>
          <span className="text-[11px] font-mono font-medium text-ox-subtle tracking-[0.10em] truncate flex items-center gap-1.5">
            <span className="opacity-50">ID</span>
            <span>{vehicle.model}</span>
          </span>
        </div>

        {/* FOOTER: price on the left, active indicator on the right */}
        <div className="flex items-center justify-between gap-3 min-w-0">
          <span className="text-[19px] font-mono font-semibold text-ox-bright leading-none whitespace-nowrap tracking-tight">
            ${formatPrice(vehicle.price)}
          </span>
          {isActive ? (
            <span className="ox-chip-bright animate-fade-in whitespace-nowrap">
              SELECTED
            </span>
          ) : (
            <span className="text-[10px] font-mono font-medium text-ox-muted uppercase tracking-[0.14em] whitespace-nowrap">
              Tap to view
            </span>
          )}
        </div>
      </div>

      {/* ─── RIGHT COLUMN: fixed image plate, perfectly centered ─── */}
      <div className="z-10 self-center w-[168px] h-[112px] rounded-[12px] flex items-center justify-center relative overflow-hidden border border-white/[0.04]"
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
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path d="M3 12h2l1.5-4h11l1.5 4h2v6h-2v-1H5v1H3v-6Zm3.5-2L8 7h8l1.5 3h-11Zm.5 4a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm10 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"
                    fill="rgba(255,255,255,0.18)"/>
            </svg>
          </span>
        )}
        <img
          src={src}
          onLoad={onLoad}
          onError={onError}
          alt={vehicle.name}
          decoding="async"
          referrerPolicy="no-referrer"
          className={`relative max-h-[104px] max-w-[160px] object-contain transition-all duration-300 ${
            loaded ? 'opacity-100' : 'opacity-0'
          } ${isActive ? 'scale-105' : 'scale-100'}`}
          style={{ filter: 'drop-shadow(0 10px 20px rgba(0,0,0,0.6))' }}
        />
      </div>
    </button>
  );
});

export default VehicleBox;
