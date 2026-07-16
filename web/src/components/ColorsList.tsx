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
    <div className="flex flex-col gap-3">
      {/* Preview + hex + native picker */}
      <div className="flex items-center gap-3">
        <label
          className="relative w-9 h-9 rounded-[8px] border border-white/10 shrink-0 cursor-pointer overflow-hidden"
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

        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
          <span className="text-[11px] font-bold tracking-normal text-ox-bright">
            {t('paint.hex')}
          </span>
          <div className="flex items-center gap-1">
            <span className="text-[13px] font-mono font-bold text-ox-subtle">#</span>
            <input
              type="text"
              value={hexDraft}
              onChange={(e) => applyHex(e.target.value)}
              className="bg-transparent outline-none text-[13px] font-mono font-bold text-ox-bright tracking-wider w-full min-w-0"
              maxLength={6}
              spellCheck={false}
            />
          </div>
        </div>

        <div className="flex flex-col items-end gap-0.5">
          <span className="text-[11px] font-bold tracking-normal text-ox-bright">{t('paint.rgb')}</span>
          <span className="text-[12px] font-mono font-semibold text-ox-text tabular-nums whitespace-nowrap">
            {r}, {g}, {b}
          </span>
        </div>
      </div>

      {/* RGB sliders */}
      <div className="flex flex-col gap-2">
        {CHANNELS.map(({ key, tint }) => {
          const v = channelValue(key);
          return (
            <div key={key} className="flex items-center gap-2.5">
              <span
                className="text-[12px] font-mono font-bold w-3.5 text-center"
                style={{ color: tint }}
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
                  background: `linear-gradient(90deg, ${tint}33 0%, ${tint} ${(v / 255) * 100}%, rgba(255,255,255,0.08) ${(v / 255) * 100}%, rgba(255,255,255,0.08) 100%) center / 100% 6px no-repeat`,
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
                className="w-11 bg-transparent border border-white/15 rounded-md px-1.5 py-0.5 text-[11px] font-mono font-bold text-ox-bright tabular-nums text-right outline-none focus:border-white/40"
              />
            </div>
          );
        })}
      </div>

      <div className="ox-divider" />

      {/* Presets grid */}
      <div className="flex flex-col gap-2">
        <span className="text-[11px] font-bold tracking-normal text-ox-bright">
          {t('paint.presets')}
        </span>
        <div className="grid grid-cols-7 gap-2">
          {COLOR_PALETTE.map((presetHex, i) => {
            const isPicked = hex === presetHex.toUpperCase();
            return (
              <button
                key={`${presetHex}-${i}`}
                type="button"
                onClick={() => onPickPreset(presetHex)}
                className={`aspect-square rounded-[8px] border-2 transition-all duration-150 hover:scale-110 ${
                  isPicked
                    ? 'border-white scale-110 shadow-[0_0_0_3px_rgb(var(--nex-accent-rgb)_/_0.25)]'
                    : 'border-white/10 hover:border-white/40'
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
