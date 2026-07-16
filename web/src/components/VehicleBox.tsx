import { forwardRef, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { FaCar } from 'react-icons/fa6';
import { useMenu } from '@/store/MenuContext';
import { fadeUp, useTilt } from '@/utils/motion';
import { t } from '@/locale';
import type { Vehicle } from '@/types';

// FiveM's official docs serve a webp per vanilla spawn code at
// /vehicles/<model>.webp. Higher hit-rate than the old community PNG mirror
// and CEF supports webp natively.
const REMOTE = (model: string) =>
  `https://docs.fivem.net/vehicles/${model}.webp`;
// Bundled per-category fallbacks — every category PNG ships under /web/build/public/.
const CATEGORY_IMG = (category?: string | null) =>
  category ? `public/${category}.png` : 'public/error.png';
// Final emergency fallback if even the category PNG is missing.
const ERROR_IMG = 'public/error.png';

interface Props {
  vehicle: Vehicle;
}

const formatPrice = (n: number) =>
  n.toLocaleString('en-US', { maximumFractionDigits: 0 });

const tierFor = (price: number) => {
  if (price >= 1_000_000) return t('tier.exotic');
  if (price >=   250_000) return t('tier.premium');
  if (price >=    75_000) return t('tier.standard');
  return t('tier.budget');
};

const VehicleBox = forwardRef<HTMLButtonElement, Props>(function VehicleBox({ vehicle }, ref) {
  const { activeVehicle, setVehicle, buildInfo } = useMenu();
  const isActive = activeVehicle?.model === vehicle.model;

  // ── Game-build gating ──
  const minBuild    = vehicle.minBuild ?? 0;
  const unsupported = vehicle.supported === false;
  const gbOn        = buildInfo?.enabled !== false;
  const enforce     = gbOn && buildInfo?.mode === 'block';
  const blocked     = unsupported && enforce;      // can't be picked / bought
  const showBadge   = gbOn && (buildInfo?.showBadge ?? true) && minBuild > 0;
  // Pointer-driven 3D tilt — the card leans toward the cursor (hotel signature).
  const tilt = useTilt(6);

  const [src, setSrc] = useState<string>(() => REMOTE(vehicle.model));
  const [loaded, setLoaded] = useState(false);
  // Stage 0 = remote CDN, 1 = local category PNG, 2 = generic error PNG.
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  const imgRef = useRef<HTMLImageElement | null>(null);

  // Reset to the remote URL whenever the card's vehicle changes.
  useEffect(() => {
    setSrc(REMOTE(vehicle.model));
    setLoaded(false);
    setStage(0);
  }, [vehicle.model]);

  // CEF cache race: when the new src is already in the disk cache, the <img>
  // can complete BEFORE React attaches the onLoad handler. `loaded` then
  // stays false, the timeout fires, and we needlessly swap to the category
  // PNG. Probe the DOM after the commit and lift `loaded` if the browser
  // has already finished with a successful decode.
  useEffect(() => {
    const node = imgRef.current;
    if (node && node.complete && node.naturalHeight > 0) {
      setLoaded(true);
    }
  }, [src]);

  // Fallback timeout. Applied to every non-terminal stage so a hung
  // category PNG can't strand the card on a spinner either. Inside the
  // timer we trust the DOM (img.complete + naturalHeight) over our state
  // — same cache-race reason as above.
  useEffect(() => {
    if (loaded || stage >= 2) return;
    const t = window.setTimeout(() => {
      const node = imgRef.current;
      if (node && node.complete && node.naturalHeight > 0) {
        setLoaded(true);
        return;
      }
      if (stage === 0) {
        setSrc(CATEGORY_IMG(vehicle.category));
        setStage(1);
      } else if (stage === 1) {
        setSrc(ERROR_IMG);
        setStage(2);
      }
    }, 6000);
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
    // Guard against the browser firing onLoad for an error-image that has
    // naturalHeight 0 (some CEF builds report success then deliver nothing).
    const node = imgRef.current;
    if (node && node.naturalHeight === 0) {
      onError();
      return;
    }
    setLoaded(true);
  };

  return (
    <motion.button
      ref={ref}
      type="button"
      onClick={() => { if (!blocked) setVehicle(vehicle); }}
      aria-disabled={blocked}
      title={blocked ? t('build.blocked_title', minBuild) : undefined}
      variants={fadeUp}
      whileTap={blocked ? undefined : { scale: 0.985 }}
      {...(blocked ? {} : tilt.handlers)}
      style={blocked ? undefined : tilt.style}
      className={`ox-card relative overflow-hidden flex-shrink-0 h-[112px] w-full grid grid-cols-[minmax(0,1fr)_104px] gap-3 px-3.5 py-2.5 text-left ${
        isActive ? 'is-active' : ''
      } ${blocked ? 'opacity-55 grayscale-[0.7] cursor-not-allowed' : ''}`}
    >
      {isActive && (
        <span
          aria-hidden
          className="pointer-events-none absolute -right-12 top-1/2 -translate-y-1/2 w-56 h-56 rounded-full opacity-50"
          style={{ background: 'rgb(var(--nex-accent-rgb) / 0.16)', filter: 'blur(72px)' }}
        />
      )}

      {/* ─── LEFT COLUMN: text content, three balanced rows ─── */}
      <div className="z-10 min-w-0 grid grid-rows-[auto_1fr_auto] h-full">
        {/* HEADER: brand on the left (plain text — no chip), build badge + tier on the right */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <span className="text-[10px] font-mono font-semibold text-ox-subtle uppercase tracking-wider truncate max-w-[55%]">
            {vehicle.brand || 'Generic'}
          </span>
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            {showBadge && (
              <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded leading-none ${
                unsupported
                  ? 'bg-amber-500/15 text-amber-300 border border-amber-400/30'
                  : 'text-ox-subtle border border-white/10'
              }`}>
                {unsupported ? '⚠ ' : ''}b{minBuild}
              </span>
            )}
            <span className="text-[10px] font-mono font-semibold text-ox-text">
              {tierFor(vehicle.price)}
            </span>
          </span>
        </div>

        {/* BODY: just the vehicle name, vertically centred — the spawn id was
            redundant noise that pushed the name and price apart. */}
        <div className="flex items-center min-w-0">
          <span className="text-[15px] font-bold text-ox-bright leading-[1.15] truncate">
            {vehicle.name}
          </span>
        </div>

        {/* FOOTER: price on the left, subtle active dot on the right */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <span className="text-[16px] font-mono font-bold text-ox-bright leading-none whitespace-nowrap tracking-tight">
            ${formatPrice(vehicle.price)}
          </span>
          {blocked ? (
            <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-300 whitespace-nowrap">
              🔒 {t('build.requires', minBuild)}
            </span>
          ) : isActive && (
            <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-ox-bright animate-fade-in whitespace-nowrap">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-ox-bright" />
              {t('list.selected')}
            </span>
          )}
        </div>
      </div>

      {/* ─── RIGHT COLUMN: fixed image plate, perfectly centered ─── */}
      <div className="z-10 self-center w-[104px] h-[74px] rounded-[10px] flex items-center justify-center relative overflow-hidden border border-white/[0.04]"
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
          ref={imgRef}
          src={src}
          onLoad={onLoad}
          onError={onError}
          alt={vehicle.name}
          decoding="async"
          referrerPolicy="no-referrer"
          className={`relative max-h-[68px] max-w-[96px] object-contain transition-all duration-300 ${
            loaded ? 'opacity-100' : 'opacity-0'
          } ${isActive ? 'scale-105' : 'scale-100'}`}
          style={{ filter: 'drop-shadow(0 8px 16px rgba(0,0,0,0.6))' }}
        />
      </div>
    </motion.button>
  );
});

export default VehicleBox;
