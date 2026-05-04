import React, { forwardRef } from 'react';
import CustomCheckbox from './CustomCheckbox';
import type { MenuItem } from '../../../typings';
import { isIconUrl } from '../../../utils/isIconUrl';
import { IconProp } from '@fortawesome/fontawesome-svg-core';
import LibIcon from '../../../components/LibIcon';

interface Props { item: MenuItem; index: number; scrollIndex: number; checked: boolean; }

const ListItem = forwardRef<Array<HTMLDivElement | null>, Props>(({ item, index, scrollIndex, checked }, ref) => (
  <div
    tabIndex={index}
    className="h-[56px] outline-none transition-colors duration-100 border-b border-[rgba(255,255,255,0.04)] last:border-b-0 focus:bg-[rgba(255,255,255,0.05)]"
    style={{ scrollMargin: 8 }}
    key={`item-${index}`}
    ref={(el: HTMLDivElement) => { if (ref) (ref as any).current = [...(ref as any).current, el]; }}
  >
    <div className="flex items-center gap-3 px-4 h-full">
      {item.icon && (
        <div className="flex items-center justify-center w-7 h-7 flex-shrink-0">
          {typeof item.icon === 'string' && isIconUrl(item.icon) ? (
            <img src={item.icon} alt="" className="max-w-[28px] rounded" />
          ) : (
            <LibIcon icon={item.icon as IconProp} fixedWidth style={{ fontSize: 18, color: item.iconColor || '#a1a1aa' }} animation={item.iconAnimation} />
          )}
        </div>
      )}
      {Array.isArray(item.values) ? (
        <div className="flex items-center justify-between w-full">
          <div className="flex flex-col">
            <span className="text-[11px] uppercase tracking-wider text-ox-muted">{item.label}</span>
            <span className="text-[13px] text-ox-bright">{typeof item.values[scrollIndex] === 'object' ? (item.values[scrollIndex] as any).label : item.values[scrollIndex]}</span>
          </div>
          <div className="flex items-center gap-1 text-ox-dim">
            <LibIcon icon="chevron-left" className="text-[11px]" />
            <span className="text-[12px] text-ox-muted tabular-nums">{scrollIndex + 1}/{item.values.length}</span>
            <LibIcon icon="chevron-right" className="text-[11px]" />
          </div>
        </div>
      ) : item.checked !== undefined ? (
        <div className="flex items-center justify-between w-full">
          <span className="text-[13px] text-ox-text">{item.label}</span>
          <CustomCheckbox checked={checked} />
        </div>
      ) : item.progress !== undefined ? (
        <div className="flex flex-col w-full gap-1.5">
          <span className="text-[13px] text-ox-text">{item.label}</span>
          <div className="w-full h-[3px] rounded-full bg-[rgba(255,255,255,0.04)]">
            <div className="h-full rounded-full bg-white/50 transition-all duration-300" style={{ width: `${item.progress}%` }} />
          </div>
        </div>
      ) : (
        <span className="text-[13px] text-ox-text">{item.label}</span>
      )}
    </div>
  </div>
));

export default React.memo(ListItem);
