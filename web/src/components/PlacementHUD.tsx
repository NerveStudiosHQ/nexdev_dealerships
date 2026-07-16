/**
 * nex_dealerships - PlacementHUD
 *
 * Bottom-of-screen overlay shown while client/displayplacement.lua has
 * the player placing a holographic display vehicle. NUI focus is OFF
 * during this time, so this surface is purely cosmetic - keypresses go
 * to the game and the Lua side reads them via IsControl* natives.
 *
 * pointer-events:none ensures the HUD never accidentally swallows a
 * click even if focus were re-acquired.
 */
import { FaArrowLeft, FaArrowRight, FaArrowUp, FaArrowDown, FaArrowsRotate, FaCheck, FaXmark, FaCrosshairs } from 'react-icons/fa6';
import { t } from '@/locale';

export default function PlacementHUD() {
  return (
    <div className="fixed inset-0 z-[60] pointer-events-none animate-fade-in font-sans text-ox-text">
      {/* Center crosshair — tiny dot + 4 ticks so the player knows the
          ghost vehicle anchors to the camera ray. */}
      <Crosshair />

      {/* Top centered title + subtitle */}
      <div className="absolute top-[6vh] left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5">
        <div className="ox-panel nex-edge-light relative overflow-hidden px-5 py-2.5 flex items-center gap-2.5">
          <FaCrosshairs size={14} className="text-ox-bright" />
          <span className="text-[12px] font-bold uppercase tracking-[0.18em] text-ox-bright">
            {t('placement.title')}
          </span>
        </div>
        <span className="text-[11px] font-semibold text-white/60">
          {t('placement.subtitle')}
        </span>
      </div>

      {/* Bottom keybind dock */}
      <div className="absolute bottom-[5vh] left-1/2 -translate-x-1/2">
        <div className="ox-panel px-6 py-4 flex items-center gap-5">
          <Group label={t('placement.rotate')}>
            <Key>Q</Key>
            <Key>E</Key>
          </Group>

          <Sep />

          <Group label={t('placement.fine_rotate')}>
            <Key><FaArrowLeft size={11} /></Key>
            <Key><FaArrowRight size={11} /></Key>
          </Group>

          <Sep />

          <Group label={t('placement.height')}>
            <Key><FaArrowUp size={11} /></Key>
            <Key><FaArrowDown size={11} /></Key>
          </Group>

          <Sep tall />

          <Group label={t('placement.confirm')} tone="confirm">
            <Key tone="confirm" wide>
              <FaCheck size={11} />
              <span className="text-[10px] font-bold tracking-wider">ENTER</span>
            </Key>
          </Group>

          <Group label={t('placement.cancel')} tone="cancel">
            <Key tone="cancel" wide>
              <FaXmark size={11} />
              <span className="text-[10px] font-bold tracking-wider">BACKSPACE</span>
            </Key>
          </Group>
        </div>
      </div>

      {/* Side hint: spinning rotate icon, just a small visual flourish */}
      <div className="absolute bottom-[5vh] right-[3vw] flex items-center gap-2 opacity-50">
        <FaArrowsRotate size={12} className="text-white/70" />
        <span className="text-[10px] font-mono font-semibold text-white/70 tracking-wider">
          NEX // PLACEMENT
        </span>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
   Subcomponents
   --------------------------------------------------------------------------- */

function Crosshair() {
  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <div className="relative w-6 h-6 flex items-center justify-center">
        <span className="block w-[3px] h-[3px] rounded-full bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.5)] animate-glow-pulse" />
        <span className="absolute left-0  top-1/2 -translate-y-1/2 w-1.5 h-[1px] bg-white/80" />
        <span className="absolute right-0 top-1/2 -translate-y-1/2 w-1.5 h-[1px] bg-white/80" />
        <span className="absolute top-0    left-1/2 -translate-x-1/2 h-1.5 w-[1px] bg-white/80" />
        <span className="absolute bottom-0 left-1/2 -translate-x-1/2 h-1.5 w-[1px] bg-white/80" />
      </div>
    </div>
  );
}

type Tone = 'default' | 'confirm' | 'cancel';

function Group({
  label, children, tone = 'default',
}: { label: string; children: React.ReactNode; tone?: Tone }) {
  const labelTone =
    tone === 'confirm' ? 'text-emerald-300' :
    tone === 'cancel'  ? 'text-red-300'     :
                         'text-white/55';
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="flex items-center gap-1">
        {children}
      </div>
      <span className={`text-[10px] font-bold uppercase tracking-[0.14em] ${labelTone}`}>
        {label}
      </span>
    </div>
  );
}

function Key({
  children, tone = 'default', wide = false,
}: { children: React.ReactNode; tone?: Tone; wide?: boolean }) {
  const palette =
    tone === 'confirm'
      ? 'bg-gradient-to-b from-emerald-300 to-emerald-500 text-black border-emerald-200/80 shadow-[0_2px_0_0_rgba(0,0,0,0.4),0_0_0_1px_rgba(255,255,255,0.1)_inset]'
    : tone === 'cancel'
      ? 'bg-gradient-to-b from-red-300 to-red-500 text-black border-red-200/80 shadow-[0_2px_0_0_rgba(0,0,0,0.4),0_0_0_1px_rgba(255,255,255,0.1)_inset]'
      : 'bg-gradient-to-b from-zinc-100 to-zinc-300 text-black border-white/60 shadow-[0_2px_0_0_rgba(0,0,0,0.45),0_0_0_1px_rgba(255,255,255,0.18)_inset]';

  return (
    <span
      className={`flex items-center justify-center gap-1.5 rounded-md border font-bold ${palette}`}
      style={{
        minWidth: wide ? 76 : 24,
        height:   24,
        padding:  wide ? '0 8px' : 0,
        fontSize: 12,
        lineHeight: 1,
      }}
    >
      {children}
    </span>
  );
}

function Sep({ tall = false }: { tall?: boolean }) {
  return (
    <span
      className="bg-white/10"
      style={{ width: 1, height: tall ? 36 : 28, alignSelf: 'center' }}
    />
  );
}
