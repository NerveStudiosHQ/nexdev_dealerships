import { useState } from 'react';
import { COLOR_PALETTE } from '@/store/MenuContext';
import { fetchNui } from '@/utils/fetchNui';

const hexToRgb = (hex: string) => {
  const v = parseInt(hex.replace('#', ''), 16);
  return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255 };
};

export default function ColorsList() {
  const [picked, setPicked] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);

  const onPick = (hex: string) => {
    setPicked(hex);
    fetchNui('setColor', hexToRgb(hex));
  };

  const display = hover || picked;

  return (
    <div className="ox-panel p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ox-subtle">
          {display ? 'Hex' : `${COLOR_PALETTE.length} colours`}
        </span>
        {display && (
          <span className="text-[13px] font-mono font-semibold text-ox-bright">
            {display.toUpperCase()}
          </span>
        )}
      </div>

      <div className="grid grid-cols-7 gap-2.5">
        {COLOR_PALETTE.map((hex, i) => {
          const isPicked = picked === hex;
          return (
            <button
              key={`${hex}-${i}`}
              type="button"
              onClick={() => onPick(hex)}
              onMouseEnter={() => setHover(hex)}
              onMouseLeave={() => setHover(null)}
              className={`aspect-square rounded-[10px] border-2 transition-all duration-150 hover:scale-110 ${
                isPicked ? 'border-white scale-110 shadow-[0_0_0_3px_rgba(255,255,255,0.18)]'
                         : 'border-white/10 hover:border-white/40'
              }`}
              style={{ background: hex }}
              aria-label={`Set colour ${hex}`}
            />
          );
        })}
      </div>
    </div>
  );
}
