import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNuiEvent } from '../../../hooks/useNuiEvent';
import ListItem from './ListItem';
import Header from './Header';
import FocusTrap from 'focus-trap-react';
import { AnimatePresence, motion } from 'framer-motion';
import { fetchNui } from '../../../utils/fetchNui';
import type { MenuPosition, MenuSettings } from '../../../typings';
import LibIcon from '../../../components/LibIcon';

const posStyle: Record<MenuPosition, React.CSSProperties> = {
  'top-left': { top: 0, left: 0, margin: 5 },
  'top-right': { top: 0, right: 0, margin: 5 },
  'bottom-left': { bottom: 0, left: 0, margin: 5 },
  'bottom-right': { bottom: 0, right: 0, margin: 5 },
};

const ListMenu: React.FC = () => {
  const [menu, setMenu] = useState<MenuSettings>({ position: 'top-left', title: '', items: [] });
  const [selected, setSelected] = useState(0);
  const [visible, setVisible] = useState(false);
  const [indexStates, setIndexStates] = useState<Record<number, number>>({});
  const [checkedStates, setCheckedStates] = useState<Record<number, boolean>>({});
  const listRefs = useRef<Array<HTMLDivElement | null>>([]);
  const firstRenderRef = useRef(false);

  const closeMenu = (ignoreFetch?: boolean, keyPressed?: string, forceClose?: boolean) => {
    if (menu.canClose === false && !forceClose) return;
    setVisible(false);
    if (!ignoreFetch) fetchNui('closeMenu', keyPressed);
  };

  const moveMenu = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (firstRenderRef.current) firstRenderRef.current = false;
    switch (e.code) {
      case 'ArrowDown': setSelected((s) => (s >= menu.items.length - 1 ? 0 : s + 1)); break;
      case 'ArrowUp': setSelected((s) => (s <= 0 ? menu.items.length - 1 : s - 1)); break;
      case 'ArrowRight':
        if (Array.isArray(menu.items[selected].values))
          setIndexStates({ ...indexStates, [selected]: indexStates[selected] + 1 <= menu.items[selected].values!.length - 1 ? indexStates[selected] + 1 : 0 });
        break;
      case 'ArrowLeft':
        if (Array.isArray(menu.items[selected].values))
          setIndexStates({ ...indexStates, [selected]: indexStates[selected] - 1 >= 0 ? indexStates[selected] - 1 : menu.items[selected].values!.length - 1 });
        break;
      case 'Enter':
        if (!menu.items[selected]) return;
        if (menu.items[selected].checked !== undefined && !menu.items[selected].values)
          return setCheckedStates({ ...checkedStates, [selected]: !checkedStates[selected] });
        fetchNui('confirmSelected', [selected, indexStates[selected]]).catch();
        if (menu.items[selected].close === undefined || menu.items[selected].close) setVisible(false);
        break;
    }
  };

  useEffect(() => { if (menu.items[selected]?.checked === undefined || firstRenderRef.current) return; const t = setTimeout(() => { fetchNui('changeChecked', [selected, checkedStates[selected]]).catch(); }, 100); return () => clearTimeout(t); }, [checkedStates]);
  useEffect(() => { if (!menu.items[selected]?.values || firstRenderRef.current) return; const t = setTimeout(() => { fetchNui('changeIndex', [selected, indexStates[selected]]).catch(); }, 100); return () => clearTimeout(t); }, [indexStates]);

  useEffect(() => {
    if (!menu.items[selected]) return;
    listRefs.current[selected]?.scrollIntoView({ block: 'nearest', inline: 'start' });
    listRefs.current[selected]?.focus({ preventScroll: true });
    const t = setTimeout(() => {
      fetchNui('changeSelected', [selected, menu.items[selected].values ? indexStates[selected] : menu.items[selected].checked ? checkedStates[selected] : null, menu.items[selected].values ? 'isScroll' : menu.items[selected].checked ? 'isCheck' : null]).catch();
    }, 100);
    return () => clearTimeout(t);
  }, [selected, menu]);

  useEffect(() => { if (!visible) return; const h = (e: KeyboardEvent) => { if (['Escape', 'Backspace'].includes(e.code)) closeMenu(false, e.code); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [visible]);

  useNuiEvent('closeMenu', () => closeMenu(true, undefined, true));
  useNuiEvent('setMenu', (data: MenuSettings) => {
    firstRenderRef.current = true;
    if (!data.startItemIndex || data.startItemIndex < 0) data.startItemIndex = 0;
    else if (data.startItemIndex >= data.items.length) data.startItemIndex = data.items.length - 1;
    setSelected(data.startItemIndex);
    if (!data.position) data.position = 'top-left';
    listRefs.current = [];
    setMenu(data); setVisible(true);
    const ai: Record<number, number> = {}; const ci: Record<number, boolean> = {};
    for (let i = 0; i < data.items.length; i++) {
      if (Array.isArray(data.items[i].values)) ai[i] = (data.items[i].defaultIndex || 1) - 1;
      else if (data.items[i].checked !== undefined) ci[i] = data.items[i].checked || false;
    }
    setIndexStates(ai); setCheckedStates(ci);
    listRefs.current[data.startItemIndex]?.focus();
  });

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: -8, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.98 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="absolute font-sans pointer-events-none" style={{ ...posStyle[menu.position || 'top-left'], width: 384 }}>
          <Header title={menu.title} />
          <div className="bg-[#0f0f11] border border-t-0 border-[rgba(255,255,255,0.07)] overflow-hidden" style={{ maxHeight: 415, borderBottomLeftRadius: menu.items.length <= 6 || selected === menu.items.length - 1 ? 14 : 0, borderBottomRightRadius: menu.items.length <= 6 || selected === menu.items.length - 1 ? 14 : 0 }}
            onKeyDown={(e) => moveMenu(e)}>
            <FocusTrap active={visible}>
              <div className="overflow-y-auto" style={{ maxHeight: 415 }}>
                {menu.items.map((item, index) => (
                  <React.Fragment key={`menu-item-${index}`}>
                    {item.label && <ListItem index={index} item={item} scrollIndex={indexStates[index]} checked={checkedStates[index]} ref={listRefs} />}
                  </React.Fragment>
                ))}
              </div>
            </FocusTrap>
          </div>
          {menu.items.length > 6 && selected !== menu.items.length - 1 && (
            <div className="bg-[#0f0f11] border border-t-0 border-[rgba(255,255,255,0.07)] rounded-b-ox-lg text-center h-[24px] flex items-center justify-center">
              <LibIcon icon="chevron-down" className="text-ox-dim text-[14px]" />
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ListMenu;
