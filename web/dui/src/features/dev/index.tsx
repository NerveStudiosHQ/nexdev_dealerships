import { debugAlert } from './debug/alert';
import { debugContext } from './debug/context';
import { debugInput } from './debug/input';
import { debugMenu } from './debug/menu';
import { debugCustomNotification } from './debug/notification';
import { debugCircleProgressbar, debugProgressbar } from './debug/progress';
import { debugTextUI } from './debug/textui';
import { debugSkillCheck } from './debug/skillcheck';
import { useState } from 'react';
import { debugRadial } from './debug/radial';
import LibIcon from '../../components/LibIcon';
import { AnimatePresence, motion } from 'framer-motion';

const DevBtn: React.FC<{ onClick: () => void; children: React.ReactNode }> = ({ onClick, children }) => (
  <button onClick={onClick} className="w-full py-2 px-3 text-[13px] text-left text-ox-subtle hover:text-ox-bright hover:bg-[rgba(255,255,255,0.03)] rounded-ox-sm transition-colors duration-100 cursor-pointer">{children}</button>
);

const Dev: React.FC = () => {
  const [opened, setOpened] = useState(false);
  return (
    <>
      <button onClick={() => setOpened(true)} className="absolute bottom-10 right-10 w-11 h-11 rounded-full flex items-center justify-center cursor-pointer z-50 bg-white text-[#09090b] hover:bg-[#e4e4e7] transition-colors duration-150">
        <LibIcon icon="wrench" fontSize={16} />
      </button>
      <AnimatePresence>
        {opened && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-black/50" onClick={() => setOpened(false)} />
            <motion.div initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="fixed left-0 top-0 bottom-0 z-50 w-[300px] bg-[#0f0f11] border-r border-[rgba(255,255,255,0.07)] overflow-y-auto">
              <div className="px-4 py-4"><h2 className="text-[14px] font-semibold text-ox-bright">Developer Tools</h2><p className="text-[11px] text-ox-dim mt-0.5">Test UI components</p></div>
              <div className="h-px bg-[rgba(255,255,255,0.06)]" />
              <div className="flex flex-col gap-0.5 p-2">
                <DevBtn onClick={() => debugInput()}>Input Dialog</DevBtn>
                <DevBtn onClick={() => debugAlert()}>Alert Dialog</DevBtn>
                <div className="h-px bg-[rgba(255,255,255,0.04)] my-1" />
                <DevBtn onClick={() => debugContext()}>Context Menu</DevBtn>
                <DevBtn onClick={() => debugMenu()}>List Menu</DevBtn>
                <DevBtn onClick={() => debugRadial()}>Radial Menu</DevBtn>
                <div className="h-px bg-[rgba(255,255,255,0.04)] my-1" />
                <DevBtn onClick={() => debugCustomNotification()}>Notification</DevBtn>
                <div className="h-px bg-[rgba(255,255,255,0.04)] my-1" />
                <DevBtn onClick={() => debugProgressbar()}>Progress Bar</DevBtn>
                <DevBtn onClick={() => debugCircleProgressbar()}>Progress Circle</DevBtn>
                <div className="h-px bg-[rgba(255,255,255,0.04)] my-1" />
                <DevBtn onClick={() => debugTextUI()}>Text UI</DevBtn>
                <div className="h-px bg-[rgba(255,255,255,0.04)] my-1" />
                <DevBtn onClick={() => debugSkillCheck()}>Skill Check</DevBtn>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export default Dev;
