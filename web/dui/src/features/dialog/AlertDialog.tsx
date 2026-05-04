import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { useNuiEvent } from '../../hooks/useNuiEvent';
import { fetchNui } from '../../utils/fetchNui';
import { useLocales } from '../../providers/LocaleProvider';
import remarkGfm from 'remark-gfm';
import type { AlertProps } from '../../typings';
import MarkdownComponents from '../../config/MarkdownComponents';
import { AnimatePresence, motion } from 'framer-motion';

const AlertDialog: React.FC = () => {
  const { locale } = useLocales();
  const [opened, setOpened] = useState(false);
  const [d, setD] = useState<AlertProps>({ header: '', content: '' });

  const closeAlert = (btn: string) => { setOpened(false); fetchNui('closeAlert', btn); };

  useNuiEvent('sendAlert', (data: AlertProps) => { setD(data); setOpened(true); });
  useNuiEvent('closeAlertDialog', () => setOpened(false));

  const sz = d.size === 'xs' ? 380 : d.size === 'lg' ? 640 : d.size === 'xl' ? 780 : 500;

  return (
    <AnimatePresence>
      {opened && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease: "easeOut" }}
            className="fixed inset-0 z-40 bg-black/60" onClick={() => closeAlert('cancel')} />
          <motion.div initial={{ opacity: 0, scale: 0.95, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }} className={`fixed inset-0 z-50 flex ${d.centered ? 'items-center' : 'items-start pt-[15vh]'} justify-center`}>
            <div className="w-full bg-[#0f0f11] border border-[rgba(255,255,255,0.07)] rounded-ox-lg overflow-hidden" style={{ maxWidth: sz }}>
              <div className="px-5 pt-5 pb-3 text-[15px] font-semibold text-ox-bright">
                <ReactMarkdown components={MarkdownComponents}>{d.header}</ReactMarkdown>
              </div>
              <div className="h-px bg-[rgba(255,255,255,0.06)]" />
              <div className={`px-5 py-4 text-[13px] text-ox-subtle ${d.overflow ? 'max-h-[50vh] overflow-y-auto' : ''}`}>
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ ...MarkdownComponents, img: ({ ...props }) => <img style={{ maxWidth: '100%' }} className="rounded-ox-sm" {...props} /> }}>{d.content}</ReactMarkdown>
              </div>
              <div className="h-px bg-[rgba(255,255,255,0.06)]" />
              <div className="flex justify-end gap-2.5 px-5 py-3.5">
                {d.cancel && <button type="button" className="ox-btn" onClick={() => closeAlert('cancel')}>{d.labels?.cancel || locale.ui.cancel}</button>}
                <button type="button" className={d.cancel ? 'ox-btn-primary' : 'ox-btn'} onClick={() => closeAlert('confirm')}>{d.labels?.confirm || locale.ui.confirm}</button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default AlertDialog;
