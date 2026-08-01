import { useEffect, useRef, useState } from 'react';
import { COLOR_PALETTE } from '@/store/MenuContext';
import { fetchNui } from '@/utils/fetchNui';
import { t } from '@/locale';

const clamp = (n: number) => Math.max(0, Math.min(255, n | 0));

const hexToRgb = (hex: string) => {
  const v = parseInt(hex.replace('#', ''), 16);
  return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255 };
};

const rgbToHex = (r: number, g: number, b: number) =>
  '#' + [r, g, b].map((n) => clamp(n).toString(16).padStart(2, '0')).join('').toUpperCase();

type Channel = 'r' | 'g' | 'b';

const CHANNELS: { key: Channel; tint: string }[] = [
  { key: 'r', tint: '#ff5b5b' },
  { key: 'g', tint: '#4ade80' },
  { key: 'b', tint: '#60a5fa' },
];

export default function ColorsList() {
  const [r, setR] = useState(255);
  const [g, setG] = useState(255);
  const [b, setB] = useState(255);
  const [hexDraft, setHexDraft] = useState('FFFFFF');

  // Skip the very first effect so we don't fire setColor on mount.
  const initial = useRef(true);
  // Debounce slider/hex input so we don't blast NUI calls every pixel of drag.
  const debounce = useRef<number | undefined>(undefined);

  const hex = rgbToHex(r, g, b);

  useEffect(() => {
    setHexDraft(hex.replace('#', ''));
  }, [hex]);

  useEffect(() => {
    if (initial.current) {
      initial.current = false;
      return;
    }
    if (debounce.current) window.clearTimeout(debounce.current);
    debounce.current = window.setTimeout(() => {
      fetchNui('setColor', { r, g, b });
    }, 80);
    return () => { if (debounce.current) window.clearTimeout(debounce.current); };
  }, [r, g, b]);

  const channelValue = (k: Channel) => (k === 'r' ? r : k === 'g' ? g : b);
  const setChannel = (k: Channel, v: number) => {
    const n = clamp(v);
    if (k === 'r') setR(n);
    else if (k === 'g') setG(n);
    else setB(n);
  };

  const applyHex = (raw: string) => {
    const cleaned = raw.replace(/[^0-9a-fA-F]/g, '').slice(0, 6);
    setHexDraft(cleaned.toUpperCase());
    if (cleaned.length === 6) {
      const rgb = hexToRgb('#' + cleaned);
      setR(rgb.r); setG(rgb.g); setB(rgb.b);
    }
  };

  const onPickPreset = (presetHex: string) => {
    const rgb = hexToRgb(presetHex);
    setR(rgb.r); setG(rgb.g); setB(rgb.b);
  };

  return (
    <div className="ox-card-static flex flex-col overflow-hidden">
      {/* Swatch + hex + rgb readout, on the card's darker header band */}
      <div className="flex items-center gap-3.5 px-4 py-3.5 bg-[#1e1f23] border-b border-[#2c2e33]">
        <label
          className="relative w-12 h-12 rounded-[8px] shrink-0 cursor-pointer overflow-hidden
                     border border-[#373a40]"
          style={{ background: hex }}
          title={t('paint.open_picker')}
        >
          <input
            type="color"
            value={hex}
            onChange={(e) => applyHex(e.target.value)}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            aria-label={t('paint.pick_custom')}
          />
        </label>

        <div className="flex-1 min-w-0 flex flex-col gap-1">
          <span className="ox-label">{t('paint.hex')}</span>
          <div className="flex items-center gap-1">
            <span className="text-[15px] font-mono font-bold text-ox-dim">#</span>
            <input
              type="text"
              value={hexDraft}
              onChange={(e) => applyHex(e.target.value)}
              className="bg-transparent outline-none text-[15px] font-mono font-bold text-ox-bright w-full min-w-0"
              maxLength={6}
              spellCheck={false}
            />
          </div>
        </div>

        <div className="ox-divider-v my-1" />

        <div className="flex flex-col items-end gap-1">
          <span className="ox-label">{t('paint.rgb')}</span>
          <span className="text-[13px] font-mono font-bold text-ox-text tabular-nums whitespace-nowrap">
            {r}, {g}, {b}
          </span>
        </div>
      </div>

      {/* RGB sliders */}
      <div className="flex flex-col gap-2.5 px-4 py-3.5">
        {CHANNELS.map(({ key, tint }) => {
          const v = channelValue(key);
          return (
            <div key={key} className="flex items-center gap-3">
              <span
                className="text-[12px] font-mono font-bold w-5 h-5 rounded-[5px] flex items-center justify-center shrink-0"
                style={{ color: tint, background: `${tint}1f`, border: `1px solid ${tint}44` }}
              >
                {key.toUpperCase()}
              </span>
              <input
                type="range"
                min={0}
                max={255}
                value={v}
                onChange={(e) => setChannel(key, parseInt(e.target.value, 10))}
                className="flex-1 h-4 cursor-pointer appearance-none"
                style={{
                  // Paint a 6px gradient bar vertically centered in a 16px-tall
                  // input so the thumb (also 16px) sits perfectly on the line.
                  background: `linear-gradient(90deg, ${tint}33 0%, ${tint} ${(v / 255) * 100}%, #2c2e33 ${(v / 255) * 100}%, #2c2e33 100%) center / 100% 6px no-repeat`,
                  backgroundColor: 'transparent',
                  accentColor: tint,
                }}
              />
              <input
                type="number"
                min={0}
                max={255}
                value={v}
                onChange={(e) => setChannel(key, parseInt(e.target.value, 10) || 0)}
                className="ox-input-cell w-[54px]"
              />
            </div>
          );
        })}
      </div>

      {/* Presets grid */}
      <div className="flex flex-col gap-2.5 px-4 pt-3.5 pb-4 border-t border-[#2c2e33] bg-[#1e1f23]">
        <span className="ox-label">{t('paint.presets')}</span>
        <div className="grid grid-cols-10 gap-2">
          {COLOR_PALETTE.map((presetHex, i) => {
            const isPicked = hex === presetHex.toUpperCase();
            return (
              <button
                key={`${presetHex}-${i}`}
                type="button"
                onClick={() => onPickPreset(presetHex)}
                className={`aspect-square rounded-[7px] border transition-all duration-150 ${
                  isPicked
                    ? 'border-white scale-[1.15] shadow-[0_0_0_3px_rgb(var(--nexdev-accent-rgb)_/_0.28)] z-10'
                    : 'border-[#373a40] hover:border-white/50 hover:scale-105'
                }`}
                style={{ background: presetHex }}
                aria-label={t('paint.set_colour', presetHex)}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
