/**
 * nexdev_dealerships - PlacementHUD
 *
 * Bottom-of-screen overlay shown while client/displayplacement.lua has
 * the player placing a holographic display vehicle. NUI focus is OFF
 * during this time, so this surface is purely cosmetic - keypresses go
 * to the game and the Lua side reads them via IsControl* natives.
 *
 * pointer-events:none ensures the HUD never accidentally swallows a
 * click even if focus were re-acquired.
 */
import { FaArrowLeft, FaArrowRight, FaArrowUp, FaArrowDown, FaCheck, FaXmark, FaCrosshairs } from 'react-icons/fa6';
import { t } from '@/locale';

export default function PlacementHUD() {
  return (
    <div className="fixed inset-0 z-[60] pointer-events-none animate-fade-in font-sans text-ox-text">
      {/* Center crosshair — tiny dot + 4 ticks so the player knows the
          ghost vehicle anchors to the camera ray. */}
      <Crosshair />

      {/* Top centered title + subtitle */}
      <div className="absolute top-[58px] left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
        <div className="ox-panel px-6 py-3 flex items-center gap-2.5">
          <FaCrosshairs size={14} className="text-ox-bright" />
          <span className="text-[15px] font-bold text-ox-bright">
            {t('placement.title')}
          </span>
        </div>
        <span className="text-[12px] font-semibold text-[#c1c2c5] px-3 py-1 rounded-full
                         bg-[#141517] border border-[#2c2e33]">
          {t('placement.subtitle')}
        </span>
      </div>

      {/* Bottom keybind dock */}
      <div className="absolute bottom-[52px] left-1/2 -translate-x-1/2">
        <div className="ox-panel px-7 py-4 flex items-center gap-5">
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
              <span className="text-[11px] font-bold">Enter</span>
            </Key>
          </Group>

          <Group label={t('placement.cancel')} tone="cancel">
            <Key tone="cancel" wide>
              <FaXmark size={11} />
              <span className="text-[11px] font-bold">Backspace</span>
            </Key>
          </Group>
        </div>
      </div>

    </div>
  );
}

/* ---------------------------------------------------------------------------
   Subcomponents
   --------------------------------------------------------------------------- */

function Crosshair() {
  // Every stroke carries a dark 1px halo so the reticle stays readable against
  // a bright sky as well as a dark garage interior.
  const halo = 'shadow-[0_0_0_1px_rgba(0,0,0,0.65)]';
  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <div className="relative w-8 h-8 flex items-center justify-center">
        <span className={`block w-[4px] h-[4px] rounded-full bg-white ${halo} animate-glow-pulse`} />
        <span className={`absolute left-0   top-1/2 -translate-y-1/2 w-2.5 h-[1.5px] bg-white ${halo}`} />
        <span className={`absolute right-0  top-1/2 -translate-y-1/2 w-2.5 h-[1.5px] bg-white ${halo}`} />
        <span className={`absolute top-0    left-1/2 -translate-x-1/2 h-2.5 w-[1.5px] bg-white ${halo}`} />
        <span className={`absolute bottom-0 left-1/2 -translate-x-1/2 h-2.5 w-[1.5px] bg-white ${halo}`} />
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
                         'text-[#c1c2c5]';
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="flex items-center gap-1">
        {children}
      </div>
      <span className={`text-[12px] font-semibold ${labelTone}`}>
        {label}
      </span>
    </div>
  );
}

function Key({
  children, tone = 'default', wide = false,
}: { children: React.ReactNode; tone?: Tone; wide?: boolean }) {
  const palette =
    tone === 'confirm' ? '!bg-emerald-400 !border-emerald-300'
    : tone === 'cancel' ? '!bg-red-400 !border-red-300'
    : '';

  return (
    <span
      className={`ox-kbd ${palette}`}
      style={{ minWidth: wide ? 84 : 28, height: 28, padding: wide ? '0 10px' : '0 7px' }}
    >
      {children}
    </span>
  );
}

function Sep({ tall = false }: { tall?: boolean }) {
  return (
    <span
      className="bg-[#2c2e33]"
      style={{ width: 1, height: tall ? 40 : 30, alignSelf: 'center' }}
    />
  );
}
