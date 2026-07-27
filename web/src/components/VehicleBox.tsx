import { forwardRef, memo, useEffect, useRef, useState } from 'react';
import { FaCar } from 'react-icons/fa6';
import { staggerDelay } from '@/utils/motion';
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

// Only the cards that can be on screen at open arm the "the CDN is hanging"
// fallback timer. Beyond that the browser has not even started the request
// (images are lazy), so a big category would queue one pointless timer per
// vehicle and fire them all at once — a guaranteed hitch six seconds after
// opening. Off-screen cards still fall back correctly through onError.
const TIMER_WINDOW = 24;

interface Props {
  vehicle: Vehicle;
  /** Index within the visible list — drives the capped entrance stagger. */
  index: number;
  isActive: boolean;
  /** Build gating, resolved once by the parent rather than per card. */
  blocked: boolean;
  unsupported: boolean;
  showBadge: boolean;
  minBuild: number;
  onSelect: (vehicle: Vehicle) => void;
}

const formatPrice = (n: number) =>
  n.toLocaleString('en-US', { maximumFractionDigits: 0 });

const tierFor = (price: number) => {
  if (price >= 1_000_000) return t('tier.exotic');
  if (price >=   250_000) return t('tier.premium');
  if (price >=    75_000) return t('tier.standard');
  return t('tier.budget');
};

const VehicleBox = forwardRef<HTMLButtonElement, Props>(function VehicleBox(
  { vehicle, index, isActive, blocked, unsupported, showBadge, minBuild, onSelect }, ref,
) {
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

  // Fallback timeout for a hung request. Inside the timer we trust the DOM
  // (img.complete + naturalHeight) over our state — same cache-race reason.
  useEffect(() => {
    if (loaded || stage >= 2 || index >= TIMER_WINDOW) return;
    const timer = window.setTimeout(() => {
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
    return () => window.clearTimeout(timer);
  }, [src, loaded, stage, vehicle.category, index]);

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
    <button
      ref={ref}
      type="button"
      onClick={() => { if (!blocked) onSelect(vehicle); }}
      aria-disabled={blocked}
      title={blocked ? t('build.blocked_title', minBuild) : undefined}
      style={{ animationDelay: staggerDelay(index) }}
      className={`ox-card animate-rise relative overflow-hidden flex-shrink-0 h-[124px] w-full
                  grid grid-cols-[6px_minmax(0,1fr)_1px_132px] items-stretch text-left
                  ${isActive ? 'is-active' : ''}
                  ${blocked ? 'opacity-55 grayscale-[0.7] cursor-not-allowed' : 'active:scale-[0.985]'}`}
    >
      {/* ─── RAIL: solid accent stripe marks the current selection ─── */}
      <span
        aria-hidden
        className={`h-full transition-colors duration-150 ${isActive ? 'bg-ox-bright' : ''}`}
      />

      {/* ─── LEFT COLUMN: text content, three balanced rows ─── */}
      <div className="min-w-0 grid grid-rows-[auto_1fr_auto] h-full px-4 py-3">
        {/* HEADER: brand on the left, build badge + tier on the right */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <span className="text-[12px] font-semibold text-ox-dim truncate max-w-[55%]">
            {vehicle.brand || 'Generic'}
          </span>
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            {showBadge && (
              <span className={`text-[10.5px] font-mono font-bold px-1.5 py-0.5 rounded-[5px] leading-none ${
                unsupported
                  ? 'bg-amber-500/15 text-amber-300 border border-amber-400/30'
                  : 'text-ox-dim border border-[#2c2e33] bg-[#1a1b1e]'
              }`}>
                {unsupported ? '⚠ ' : ''}b{minBuild}
              </span>
            )}
            <span className="text-[11px] font-semibold text-ox-muted
                             px-1.5 py-1 rounded-[5px] border border-[#2c2e33] bg-[#1a1b1e] leading-none">
              {tierFor(vehicle.price)}
            </span>
          </span>
        </div>

        {/* BODY: just the vehicle name, vertically centred. */}
        <div className="flex items-center min-w-0">
          <span className="text-[17px] font-bold text-ox-bright leading-[1.15] truncate">
            {vehicle.name}
          </span>
        </div>

        {/* FOOTER: price on the left, selection marker on the right */}
        <div className="flex items-end justify-between gap-2 min-w-0">
          <span className="flex items-baseline gap-0.5 whitespace-nowrap">
            <span className="text-[13px] font-mono font-bold text-ox-muted leading-none">$</span>
            <span className="text-[19px] font-mono font-bold text-ox-bright leading-none tracking-tight tabular-nums">
              {formatPrice(vehicle.price)}
            </span>
          </span>
          {blocked ? (
            <span className="flex items-center gap-1 text-[12px] font-semibold text-amber-300 whitespace-nowrap">
              🔒 {t('build.requires', minBuild)}
            </span>
          ) : isActive && (
            <span className="flex items-center gap-1.5 text-[12px] font-semibold text-ox-bright whitespace-nowrap">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-ox-bright" />
              {t('list.selected')}
            </span>
          )}
        </div>
      </div>

      {/* ─── Hairline splitting copy from imagery ─── */}
      <span aria-hidden className="bg-[#2c2e33] my-3" />

      {/* ─── RIGHT COLUMN: image plate ─── */}
      <div className="relative self-stretch flex items-center justify-center overflow-hidden bg-[#1e1f23]">
        {!loaded && (
          <span className="absolute inset-0 flex items-center justify-center">
            <FaCar size={22} className="text-[#3f4248]" />
          </span>
        )}
        <img
          ref={imgRef}
          src={src}
          onLoad={onLoad}
          onError={onError}
          alt=""
          // Only fetch artwork for cards the player can actually see. Without
          // this, opening a large category fires one request per vehicle at
          // once. The drop-shadow filter that used to sit here is gone too —
          // it forced a filtered paint layer per card while scrolling.
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className={`relative max-h-[82px] max-w-[122px] object-contain transition-opacity duration-200 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>
    </button>
  );
});

// Memoised, and every input arrives as a prop rather than through context.
// Previously each card subscribed to MenuContext, so picking a vehicle (or
// its stats arriving) re-rendered every card in the list.
export default memo(VehicleBox);
