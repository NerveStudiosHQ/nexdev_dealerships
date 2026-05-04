import { useEffect, useState } from 'react';
import { IconProp } from '@fortawesome/fontawesome-svg-core';
import { useNuiEvent } from '../../../hooks/useNuiEvent';
import { fetchNui } from '../../../utils/fetchNui';
import { isIconUrl } from '../../../utils/isIconUrl';
import ScaleFade from '../../../transitions/ScaleFade';
import type { RadialMenuItem } from '../../../typings';
import { useLocales } from '../../../providers/LocaleProvider';
import LibIcon from '../../../components/LibIcon';

const calcFont = (t: string) => t.length > 20 ? 10 : t.length > 15 ? 11 : 12;
const splitText = (t: string, max = 15): string[] => {
  const w = t.split(' '); const lines: string[] = []; let cur = w[0];
  for (let i = 1; i < w.length; i++) { if (cur.length + w[i].length + 1 <= max) cur += ' ' + w[i]; else { lines.push(cur); cur = w[i]; } }
  lines.push(cur); return lines;
};

const PAGE = 6;
const deg2rad = (d: number) => d * (Math.PI / 180);

const RadialMenu: React.FC = () => {
  const { locale } = useLocales();
  const dim = 350 * 1.1025;
  const [visible, setVisible] = useState(false);
  const [items, setItems] = useState<RadialMenuItem[]>([]);
  const [menu, setMenu] = useState<{ items: RadialMenuItem[]; sub?: boolean; page: number }>({ items: [], sub: false, page: 1 });
  const [hovered, setHovered] = useState<number | null>(null);

  const changePage = async (inc?: boolean) => {
    setVisible(false);
    const ok: boolean = await fetchNui('radialTransition');
    if (!ok) return;
    setVisible(true); setMenu({ ...menu, page: inc ? menu.page + 1 : menu.page - 1 });
  };

  useEffect(() => {
    if (menu.items.length <= PAGE) return setItems(menu.items);
    const sl = menu.items.slice(PAGE * (menu.page - 1) - (menu.page - 1), PAGE * menu.page - menu.page + 1);
    if (PAGE * menu.page - menu.page + 1 < menu.items.length) sl[sl.length - 1] = { icon: 'ellipsis-h', label: locale.ui.more, isMore: true };
    setItems(sl);
  }, [menu.items, menu.page]);

  useNuiEvent('openRadialMenu', async (data: { items: RadialMenuItem[]; sub?: boolean; option?: string } | false) => {
    if (!data) return setVisible(false);
    let p = 1;
    if (data.option) data.items.findIndex((item, i) => item.menu == data.option && (p = Math.floor(i / PAGE) + 1));
    setMenu({ ...data, page: p }); setVisible(true);
  });
  useNuiEvent('refreshItems', (data: RadialMenuItem[]) => setMenu({ ...menu, items: data }));

  return (
    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
      onContextMenu={async () => { if (menu.page > 1) await changePage(); else if (menu.sub) fetchNui('radialBack'); }}>
      <ScaleFade visible={visible}>
        <svg style={{ overflow: 'visible' }} width={dim} height={dim} viewBox="0 0 350 350" transform="rotate(90)">
          <g transform="translate(175,175)"><circle r={175} fill="#0f0f11" /><circle r={175} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1" /></g>
          {items.map((item, index) => {
            const pie = 360 / (items.length < 3 ? 3 : items.length);
            const a = deg2rad(pie / 2 + 90); const gap = 1; const r = 175 * 0.65 - gap;
            const sin = Math.sin(a); const cos = Math.cos(a);
            const yOff = splitText(item.label, 15).length > 3 ? 3 : 0;
            const ix = 175 + sin * r; const iy = 175 + cos * r + yOff;
            const iw = Math.min(Math.max(item.iconWidth || 50, 0), 100); const ih = Math.min(Math.max(item.iconHeight || 50, 0), 100);
            const isH = hovered === index;

            return (
              <g key={index} transform={`rotate(-${index * pie} 175 175) translate(${sin * gap},${cos * gap})`} style={{ cursor: 'pointer' }}
                onClick={async () => { const ci = menu.page === 1 ? index : PAGE * (menu.page - 1) - (menu.page - 1) + index; if (!item.isMore) fetchNui('radialClick', ci); else await changePage(true); }}
                onMouseEnter={() => setHovered(index)} onMouseLeave={() => setHovered(null)}>
                <path d={`M175.01,175.01 l${175 - gap},0 A175.01,175.01 0 0,0 ${175 + (175 - gap) * Math.cos(-deg2rad(pie))},${175 + (175 - gap) * Math.sin(-deg2rad(pie))} z`}
                  fill={isH ? '#1a1a1d' : '#0f0f11'} stroke="rgba(255,255,255,0.05)" strokeWidth="0.5" style={{ transition: 'fill 0.15s ease' }} />
                <g transform={`rotate(${index * pie - 90} ${ix} ${iy})`} pointerEvents="none">
                  {typeof item.icon === 'string' && isIconUrl(item.icon)
                    ? <image href={item.icon} width={iw} height={ih} x={ix - iw / 2} y={iy - ih / 2 - ih / 4} />
                    : <LibIcon x={ix - 14.5} y={iy - 17.5} icon={item.icon as IconProp} width={30} height={30} fixedWidth color={isH ? '#fafafa' : '#71717a'} />}
                  <text x={ix} y={iy + (splitText(item.label, 15).length > 2 ? 15 : 28)} fill={isH ? '#fafafa' : '#71717a'}
                    textAnchor="middle" fontSize={calcFont(item.label)} fontFamily="Inter" fontWeight={isH ? '500' : '400'} pointerEvents="none">
                    {splitText(item.label, 15).map((l, li) => <tspan x={ix} dy={li === 0 ? 0 : '1.2em'} key={li}>{l}</tspan>)}
                  </text>
                </g>
              </g>
            );
          })}
          <g transform="translate(175,175)" style={{ cursor: 'pointer' }}
            onClick={async () => { if (menu.page > 1) await changePage(); else if (menu.sub) fetchNui('radialBack'); else { setVisible(false); fetchNui('radialClose'); } }}>
            <circle r={28} fill="#fafafa" stroke="#0f0f11" strokeWidth="3" />
          </g>
        </svg>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <LibIcon icon={!menu.sub && menu.page < 2 ? 'xmark' : 'arrow-rotate-left'} fixedWidth color="#09090b" size="lg" />
        </div>
      </ScaleFade>
    </div>
  );
};

export default RadialMenu;
