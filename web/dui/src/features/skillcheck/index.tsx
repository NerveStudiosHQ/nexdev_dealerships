import { useRef, useState } from 'react';
import { useNuiEvent } from '../../hooks/useNuiEvent';
import Indicator from './indicator';
import { fetchNui } from '../../utils/fetchNui';
import { AnimatePresence, motion } from 'framer-motion';
import type { GameDifficulty, SkillCheckProps } from '../../typings';

export const circleCircumference = 2 * 50 * Math.PI;
const rngAngle = (min: number, max: number) => Math.floor(Math.random() * (max - min)) + min;
const offsets = { easy: 50, medium: 40, hard: 25 };

const SkillCheck: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const dataRef = useRef<{ difficulty: GameDifficulty | GameDifficulty[]; inputs?: string[] } | null>(null);
  const idxRef = useRef(0);
  const [sc, setSc] = useState<SkillCheckProps>({ angle: 0, difficultyOffset: 50, difficulty: 'easy', key: 'e' });

  useNuiEvent('startSkillCheck', (data: { difficulty: GameDifficulty | GameDifficulty[]; inputs?: string[] }) => {
    dataRef.current = data; idxRef.current = 0;
    const gd = Array.isArray(data.difficulty) ? data.difficulty[0] : data.difficulty;
    const off = typeof gd === 'object' ? gd.areaSize : offsets[gd];
    const rk = data.inputs ? data.inputs[Math.floor(Math.random() * data.inputs.length)] : 'e';
    setSc({ angle: -90 + rngAngle(120, 360 - off), difficultyOffset: off, difficulty: gd, keys: data.inputs?.map((i) => i.toLowerCase()), key: rk.toLowerCase() });
    setVisible(true);
  });

  useNuiEvent('skillCheckCancel', () => { setVisible(false); fetchNui('skillCheckOver', false); });

  const handleComplete = (success: boolean) => {
    if (!dataRef.current) return;
    if (!success || !Array.isArray(dataRef.current.difficulty)) { setVisible(false); return fetchNui('skillCheckOver', success); }
    if (idxRef.current >= dataRef.current.difficulty.length - 1) { setVisible(false); return fetchNui('skillCheckOver', success); }
    idxRef.current++;
    const d = dataRef.current.difficulty[idxRef.current];
    const k = dataRef.current.inputs ? dataRef.current.inputs[Math.floor(Math.random() * dataRef.current.inputs.length)] : 'e';
    const off = typeof d === 'object' ? d.areaSize : offsets[d];
    setSc((p) => ({ ...p, angle: -90 + rngAngle(120, 360 - off), difficultyOffset: off, difficulty: d, key: k.toLowerCase() }));
  };

  const dashOff = circleCircumference - (Math.PI * 50 * sc.difficultyOffset) / 180;
  const diffLabel = typeof sc.difficulty === 'object' ? 'Custom' : sc.difficulty.charAt(0).toUpperCase() + sc.difficulty.slice(1);
  const totalChecks = dataRef.current && Array.isArray(dataRef.current.difficulty) ? dataRef.current.difficulty.length : 1;
  const currentCheck = idxRef.current + 1;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          {/* One single panel */}
          <div className="bg-[#0f0f11] border border-[rgba(255,255,255,0.07)] rounded-ox-lg overflow-hidden flex items-center">
            {/* Ring - cropped viewBox to just the ring area */}
            <div className="relative flex-shrink-0 flex items-center justify-center" style={{ width: 150, height: 150 }}>
              <svg width="150" height="150" viewBox="185 185 130 130">
                <circle cx="250" cy="250" r="50" fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="6" strokeDasharray={circleCircumference} />
                <circle transform={`rotate(${sc.angle}, 250, 250)`} cx="250" cy="250" r="50" fill="none" stroke="#fafafa" strokeWidth="6" strokeLinecap="round" strokeDasharray={circleCircumference} strokeDashoffset={dashOff} />
                <Indicator angle={sc.angle} offset={sc.difficultyOffset}
                  multiplier={sc.difficulty === 'easy' ? 1 : sc.difficulty === 'medium' ? 1.5 : sc.difficulty === 'hard' ? 1.75 : sc.difficulty.speedMultiplier}
                  handleComplete={handleComplete} skillCheck={sc} />
              </svg>
              {/* Key in center */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="flex items-center justify-center w-[26px] h-[26px] rounded-[6px] bg-[#0f0f11] border border-[rgba(255,255,255,0.12)] text-[14px] font-semibold text-ox-bright">
                  {sc.key.toUpperCase()}
                </div>
              </div>
            </div>

            {/* Vertical divider */}
            <div className="w-px self-stretch bg-[rgba(255,255,255,0.06)]" />

            {/* Instructions */}
            <div className="flex flex-col justify-center px-4 py-3.5 gap-2.5" style={{ width: 210 }}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ox-bright">Skill Check</span>
                {totalChecks > 1 && (
                  <div className="flex items-center gap-1.5">
                    {Array.from({ length: totalChecks }).map((_, i) => (
                      <div key={i} className="w-[6px] h-[6px] rounded-full" style={{ background: i < currentCheck ? '#fafafa' : 'rgba(255,255,255,0.1)' }} />
                    ))}
                  </div>
                )}
              </div>

              <div className="h-px bg-[rgba(255,255,255,0.04)]" />

              <span className="text-[12px] text-ox-subtle leading-snug">
                Press <span className="inline-flex items-center justify-center w-[18px] h-[18px] rounded-[4px] bg-[rgba(255,255,255,0.06)] text-[10px] font-semibold text-ox-bright mx-0.5 align-middle">{sc.key.toUpperCase()}</span> when the indicator reaches the highlighted zone
              </span>

              <div className="h-px bg-[rgba(255,255,255,0.04)]" />

              <div className="flex items-center justify-between">
                <span className="text-[11px] text-ox-muted">Difficulty</span>
                <span className="text-[11px] font-medium text-ox-text">{diffLabel}</span>
              </div>

              {sc.keys && sc.keys.length > 1 && (
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-ox-muted">Keys</span>
                  <div className="flex gap-1">
                    {sc.keys.map((k, i) => (
                      <span key={i} className="px-1.5 py-0.5 rounded-[3px] bg-[rgba(255,255,255,0.05)] text-[10px] font-mono text-ox-subtle">{k.toUpperCase()}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SkillCheck;
