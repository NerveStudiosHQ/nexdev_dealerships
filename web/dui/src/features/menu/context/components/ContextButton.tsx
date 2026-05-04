import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { ContextMenuProps, Option } from '../../../../typings';
import { fetchNui } from '../../../../utils/fetchNui';
import { isIconUrl } from '../../../../utils/isIconUrl';
import { IconProp } from '@fortawesome/fontawesome-svg-core';
import MarkdownComponents from '../../../../config/MarkdownComponents';
import LibIcon from '../../../../components/LibIcon';

const openMenu = (id: string | undefined) => { fetchNui<ContextMenuProps>('openContext', { id, back: false }); };
const clickContext = (id: string) => { fetchNui('clickContext', id); };

const ContextButton: React.FC<{ option: [string, Option]; isLast?: boolean }> = ({ option, isLast }) => {
  const btn = option[1];
  const key = option[0];
  const [hovered, setHovered] = useState(false);

  return (
    <div className="relative">
      <button
        className={`w-full text-left transition-colors duration-100 ${!isLast ? 'border-b border-[rgba(255,255,255,0.04)]' : ''} ${btn.disabled ? 'opacity-30 cursor-not-allowed' : btn.readOnly ? 'cursor-default' : 'cursor-pointer'}`}
        style={{ background: hovered && !btn.readOnly && !btn.disabled ? 'rgba(255,255,255,0.03)' : 'transparent' }}
        onClick={() => !btn.disabled && !btn.readOnly ? (btn.menu ? openMenu(btn.menu) : clickContext(key)) : null}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        disabled={btn.disabled}
      >
        <div className="flex items-center justify-between px-3.5 py-2.5">
          <div className="flex flex-col gap-0.5 flex-1 min-w-0">
            {(btn.title || Number.isNaN(+key)) && (
              <div className="flex items-center gap-2.5">
                {btn.icon && (
                  <div className="flex items-center justify-center w-[22px] flex-shrink-0">
                    {typeof btn.icon === 'string' && isIconUrl(btn.icon) ? (
                      <img src={btn.icon} className="max-w-[22px] rounded" alt="" />
                    ) : (
                      <LibIcon icon={btn.icon as IconProp} fixedWidth style={{ color: btn.iconColor || '#a1a1aa', fontSize: 14 }} animation={btn.iconAnimation} />
                    )}
                  </div>
                )}
                <span className="text-[13px] text-ox-text break-words">
                  <ReactMarkdown components={MarkdownComponents}>{btn.title || key}</ReactMarkdown>
                </span>
              </div>
            )}
            {btn.description && (
              <span className="text-[11px] text-ox-muted pl-[34px]">
                <ReactMarkdown components={MarkdownComponents}>{btn.description}</ReactMarkdown>
              </span>
            )}
            {btn.progress !== undefined && (
              <div className="w-full h-[3px] rounded-full bg-[rgba(255,255,255,0.04)] mt-1.5 ml-[34px] mr-2">
                <div className="h-full rounded-full bg-white/50 transition-all duration-300" style={{ width: `${btn.progress}%` }} />
              </div>
            )}
          </div>
          {(btn.menu || btn.arrow) && btn.arrow !== false && (
            <LibIcon icon="chevron-right" fixedWidth className="text-ox-dim text-[11px] flex-shrink-0 ml-2" />
          )}
        </div>
      </button>

      {hovered && !btn.disabled && (btn.metadata || btn.image) && (
        <div className="absolute left-full top-0 ml-2 z-50 max-w-[250px] w-fit bg-[#141416] border border-[rgba(255,255,255,0.08)] rounded-ox overflow-hidden">
          <div className="p-3 text-[12px] text-ox-text space-y-1">
            {btn.image && <img src={btn.image} className="w-full rounded-ox-sm mb-2" alt="" />}
            {Array.isArray(btn.metadata) ? btn.metadata.map((m: any, i: number) => (
              <div key={i}>
                <span className="text-ox-subtle">{typeof m === 'string' ? m : `${m.label}: ${m?.value ?? ''}`}</span>
                {typeof m === 'object' && m.progress !== undefined && (
                  <div className="w-full h-[2px] rounded-full bg-[rgba(255,255,255,0.04)] mt-1">
                    <div className="h-full rounded-full bg-white/40" style={{ width: `${m.progress}%` }} />
                  </div>
                )}
              </div>
            )) : typeof btn.metadata === 'object' && Object.entries(btn.metadata).map((m: any, i: number) => (
              <span key={i} className="block text-ox-subtle">{m[0]}: {m[1]}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ContextButton;
