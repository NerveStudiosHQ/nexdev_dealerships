import React from 'react';
import { useNuiEvent } from '../../hooks/useNuiEvent';
import { fetchNui } from '../../utils/fetchNui';
import { motion, AnimatePresence } from 'framer-motion';
import type { CircleProgressbarProps } from '../../typings';
import LibIcon from '../../components/LibIcon';

const R = 34;
const C = 2 * Math.PI * R;

const CircleProgressbar: React.FC = () => {
  const [visible, setVisible] = React.useState(false);
  const [dur, setDur] = React.useState(0);
  const [pos, setPos] = React.useState<'middle' | 'bottom'>('middle');
  const [value, setValue] = React.useState(0);
  const [label, setLabel] = React.useState('');
  const [key, setKey] = React.useState(0);
  const [elapsed, setElapsed] = React.useState(0);

  useNuiEvent('progressCancel', () => { setValue(99); setVisible(false); });

  useNuiEvent<CircleProgressbarProps>('circleProgress', (data) => {
    if (visible) return;
    setVisible(true); setValue(0); setElapsed(0); setLabel(data.label || ''); setDur(data.duration); setPos(data.position || 'middle'); setKey((k) => k + 1);
    const step = data.duration * 0.01;
    const startTime = Date.now();
    const iv = setInterval(() => {
      const now = Date.now();
      setElapsed(Math.floor((now - startTime) / 1000));
      setValue((v) => { const n = v + 1; if (n >= 100) clearInterval(iv); return n; });
    }, step);
  });

  const totalSecs = Math.ceil(dur / 1000);
  const remaining = Math.max(0, totalSecs - elapsed);
  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const timeStr = mins > 0 ? `${mins}:${secs.toString().padStart(2, '0')}` : `${secs}s`;

  return (
    <div className={`w-full absolute bottom-0 flex justify-center items-center ${pos === 'middle' ? 'h-full' : 'h-[20%]'}`}>
      <AnimatePresence onExitComplete={() => fetchNui('progressComplete')}>
        {visible && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="bg-[#0f0f11] border border-[rgba(255,255,255,0.07)] rounded-[28px] overflow-hidden"
          >
            <div className="flex items-center pl-3 pr-7 pt-3 pb-2 gap-5">
              {/* Ring */}
              <div className="relative w-[80px] h-[80px] flex-shrink-0">
                <motion.div
                  animate={{ rotate: -90 }}
                  transition={{ duration: 0 }}
                >
                  <svg width="80" height="80" viewBox="0 0 80 80" style={{ transform: 'rotate(-90deg)' }}>
                    <circle cx="40" cy="40" r={R} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="3.5" />
                    <circle key={key} cx="40" cy="40" r={R} fill="none" stroke="#fafafa" strokeWidth="3.5" strokeLinecap="round"
                      strokeDasharray={C} strokeDashoffset={C} onAnimationEnd={() => setVisible(false)}
                      style={{ animation: `progress-circle ${dur}ms linear forwards` }} />
                  </svg>
                </motion.div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <motion.span
                    key={value}
                    initial={{ opacity: 0.6, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="font-mono text-[16px] font-bold text-white"
                  >
                    {value}%
                  </motion.span>
                </div>
              </div>

              {/* Info */}
              <div className="flex flex-col gap-1.5 min-w-[140px]">
                <span className="text-[14px] font-semibold text-white leading-tight">{label || 'Processing'}</span>
                <div className="flex items-center gap-2">
                  <LibIcon icon="hourglass-half" className="text-[10px] text-ox-dim" animation="pulse" />
                  <span className="text-[12px] text-ox-subtle">{timeStr} remaining</span>
                </div>
                <motion.div
                  animate={{ opacity: [0.3, 0.8, 0.3] }}
                  transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
                  className="flex items-center gap-1.5 mt-0.5"
                >
                  <span className="w-[5px] h-[5px] rounded-full bg-white" />
                  <span className="text-[11px] text-ox-subtle">In progress</span>
                </motion.div>
              </div>
            </div>

            {/* Cancel row */}
            <div className="flex items-center justify-center gap-2 py-2 border-t border-[rgba(255,255,255,0.05)] bg-[rgba(255,255,255,0.015)]">
              <span className="inline-flex items-center justify-center w-[18px] h-[18px] rounded-[4px] border border-[rgba(255,255,255,0.12)] text-[10px] font-bold text-ox-subtle">X</span>
              <span className="text-[11px] text-ox-muted">Press to cancel</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CircleProgressbar;
