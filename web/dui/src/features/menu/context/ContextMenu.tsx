import { useNuiEvent } from '../../../hooks/useNuiEvent';
import { useEffect, useState } from 'react';
import { ContextMenuProps } from '../../../typings';
import ContextButton from './components/ContextButton';
import { fetchNui } from '../../../utils/fetchNui';
import ReactMarkdown from 'react-markdown';
import HeaderButton from './components/HeaderButton';
import ScaleFade from '../../../transitions/ScaleFade';
import MarkdownComponents from '../../../config/MarkdownComponents';

const openMenu = (id: string | undefined) => { fetchNui<ContextMenuProps>('openContext', { id, back: true }); };

const ContextMenu: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const [ctx, setCtx] = useState<ContextMenuProps>({ title: '', options: { '': { description: '', metadata: [] } } });

  const closeContext = () => { if (ctx.canClose === false) return; setVisible(false); fetchNui('closeContext'); };

  useEffect(() => {
    if (!visible) return;
    const handler = (e: KeyboardEvent) => { if (e.code === 'Escape') closeContext(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [visible]);

  useNuiEvent('hideContext', () => setVisible(false));
  useNuiEvent<ContextMenuProps>('showContext', async (data) => {
    if (visible) { setVisible(false); await new Promise((r) => setTimeout(r, 100)); }
    setCtx(data); setVisible(true);
  });

  return (
    <div className="absolute top-[15%] right-[25%] w-[340px] overflow-hidden" style={{ height: 580 }}>
      <ScaleFade visible={visible}>
        <div className="bg-[#0f0f11] border border-[rgba(255,255,255,0.07)] rounded-ox-lg overflow-hidden flex flex-col" style={{ maxHeight: 580 }}>
          {/* Header */}
          <div className="flex items-center h-[46px] border-b border-[rgba(255,255,255,0.06)] flex-shrink-0">
            {ctx.menu && (
              <HeaderButton icon="chevron-left" iconSize={14} handleClick={() => openMenu(ctx.menu)} />
            )}
            <div className="flex-1 text-center px-3">
              <span className="text-[13px] font-semibold text-ox-bright tracking-wide">
                <ReactMarkdown components={MarkdownComponents}>{ctx.title}</ReactMarkdown>
              </span>
            </div>
            <HeaderButton icon="xmark" canClose={ctx.canClose} iconSize={14} handleClick={closeContext} />
          </div>
          {/* Items */}
          <div className="overflow-y-auto overflow-x-hidden flex-1">
            {Object.entries(ctx.options).map((option, index) => (
              <ContextButton option={option} key={`context-item-${index}`} isLast={index === Object.entries(ctx.options).length - 1} />
            ))}
          </div>
        </div>
      </ScaleFade>
    </div>
  );
};

export default ContextMenu;
