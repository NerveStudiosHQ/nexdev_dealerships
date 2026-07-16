/**
 * Select — themed custom dropdown.
 *
 * Replaces the native <select> across the whole UI: the browser renders the
 * native option list with the OS theme (un-styleable), which clashed with the
 * dark/glass menus. This builds the list ourselves so it matches the theme.
 *
 * The popup renders in a portal on <body> with fixed positioning, so it's
 * never clipped by a modal / scroll container, and it flips above the trigger
 * when there isn't room below. Keyboard: ↑/↓/Home/End/Enter/Esc.
 *
 * Portal safety: option clicks bubble through the React tree (not the DOM), so
 * the shared Modal's backdrop onClick won't fire; we also stopPropagation on
 * the menu's mousedown to neutralise any bubble-phase outside-click handlers,
 * and stopPropagation on Esc so closing an open dropdown doesn't also close
 * the parent modal/menu.
 */
import {
  useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type KeyboardEvent as ReactKeyboardEvent, type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { FaChevronDown, FaCheck } from 'react-icons/fa6';
import { t } from '@/locale';

export interface SelectOption<T extends string | number> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
}

type Size = 'xs' | 'sm' | 'md' | 'lg';

export interface SelectProps<T extends string | number> {
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  disabled?: boolean;
  placeholder?: string;
  /** Extra classes for the trigger button (width, font-weight, etc.). */
  className?: string;
  /** Padding + text-size preset. Defaults to 'md'. */
  size?: Size;
  /** Title-case the selected label + every option label (category lists). */
  capitalize?: boolean;
  title?: string;
  'aria-label'?: string;
}

const SIZES: Record<Size, string> = {
  xs: 'px-2 py-1 text-[12px]',
  sm: 'px-2.5 py-1.5 text-[12px]',
  md: 'px-3 py-2 text-[13px]',
  lg: 'px-3 py-1.5 text-[20px] font-bold',
};

interface Pos {
  left: number;
  width: number;
  openUp: boolean;
  anchorTop: number;     // used when opening downward (style.top)
  anchorBottom: number;  // used when opening upward   (style.bottom)
  maxH: number;
}

export default function Select<T extends string | number>({
  value, onChange, options, disabled, placeholder,
  className = '', size = 'md', capitalize = false, title,
  'aria-label': ariaLabel,
}: SelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<Pos | null>(null);
  const [active, setActive] = useState(-1);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedIndex = useMemo(
    () => options.findIndex((o) => o.value === value),
    [options, value],
  );
  const selected = selectedIndex >= 0 ? options[selectedIndex] : null;

  const measure = useCallback(() => {
    const el = btnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const GAP = 6;
    const below = window.innerHeight - r.bottom - GAP;
    const above = r.top - GAP;
    const want = Math.min(288, options.length * 36 + 8);
    const openUp = below < want && above > below;
    const maxH = Math.max(120, Math.min(288, openUp ? above : below));

    // Clamp horizontally so the menu never spills off-screen.
    const estW = Math.max(r.width, 180);
    let left = r.left;
    if (left + estW > window.innerWidth - 8) left = window.innerWidth - 8 - estW;
    if (left < 8) left = 8;

    setPos({
      left,
      width: r.width,
      openUp,
      anchorTop: r.bottom + GAP,
      anchorBottom: window.innerHeight - r.top + GAP,
      maxH,
    });
  }, [options.length]);

  // Position on open; keep aligned while ancestors scroll / window resizes.
  useLayoutEffect(() => {
    if (!open) return;
    measure();
    const onMove = () => measure();
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [open, measure]);

  // Outside click closes (the menu + trigger are excluded).
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const pick = useCallback((opt: SelectOption<T>) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setOpen(false);
    btnRef.current?.focus();
  }, [onChange]);

  const moveActive = useCallback((dir: 1 | -1) => {
    setActive((cur) => {
      const n = options.length;
      if (n === 0) return -1;
      let i = cur;
      for (let step = 0; step < n; step++) {
        i = (i + dir + n) % n;
        if (!options[i]?.disabled) return i;
      }
      return cur;
    });
  }, [options]);

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        setActive(selectedIndex >= 0 ? selectedIndex : 0);
        setOpen(true);
      }
      return;
    }
    // While open, keep keys from leaking to parent modal/menu Esc handlers.
    switch (e.key) {
      case 'Escape':
        e.preventDefault(); e.stopPropagation();
        setOpen(false); btnRef.current?.focus();
        break;
      case 'ArrowDown': e.preventDefault(); moveActive(1); break;
      case 'ArrowUp':   e.preventDefault(); moveActive(-1); break;
      case 'Home':
        e.preventDefault();
        setActive(options.findIndex((o) => !o.disabled));
        break;
      case 'End':
        e.preventDefault();
        for (let i = options.length - 1; i >= 0; i--) {
          if (!options[i].disabled) { setActive(i); break; }
        }
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (active >= 0 && options[active]) pick(options[active]);
        break;
    }
  };

  // Keep the highlighted row scrolled into view.
  useEffect(() => {
    if (!open || active < 0) return;
    menuRef.current
      ?.querySelector<HTMLElement>(`[data-idx="${active}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        title={title}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (disabled) return;
          if (!open) setActive(selectedIndex);
          setOpen((o) => !o);
        }}
        onKeyDown={onKeyDown}
        className={[
          'inline-flex items-center justify-between gap-2 rounded-md text-left bg-black border',
          'text-ox-bright outline-none transition-colors',
          open ? 'border-white/40' : 'border-white/15 hover:border-white/30',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          SIZES[size],
          className,
        ].join(' ')}
      >
        <span className={`truncate min-w-0 ${capitalize ? 'capitalize' : ''}`}>
          {selected
            ? selected.label
            : (placeholder
              ? <span className="text-ox-subtle font-medium">{placeholder}</span>
              : ' ')}
        </span>
        <FaChevronDown
          size={size === 'lg' ? 12 : 10}
          className={`shrink-0 text-ox-subtle transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && pos && createPortal(
        <div
          ref={menuRef}
          role="listbox"
          onMouseDown={(e) => e.stopPropagation()}
          className="fixed z-[100000] p-1 rounded-[10px] overflow-y-auto animate-fade-in"
          style={{
            left: pos.left,
            top: pos.openUp ? undefined : pos.anchorTop,
            bottom: pos.openUp ? pos.anchorBottom : undefined,
            minWidth: pos.width,
            maxWidth: 'min(92vw, 420px)',
            maxHeight: pos.maxH,
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.012)), rgba(9,9,11,0.97)',
            border: '1px solid rgb(var(--nex-accent-rgb) / 0.16)',
            boxShadow:
              '0 24px 50px -12px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,255,255,0.05)',
          }}
        >
          {options.length === 0 && (
            <div className="px-2.5 py-2 text-[12px] text-ox-subtle font-medium">{t('common.no_options')}</div>
          )}
          {options.map((opt, i) => {
            const isSel = opt.value === value;
            const isActive = i === active;
            return (
              <button
                key={`${opt.value}`}
                type="button"
                data-idx={i}
                role="option"
                aria-selected={isSel}
                disabled={opt.disabled}
                onMouseEnter={() => !opt.disabled && setActive(i)}
                onClick={() => pick(opt)}
                className={[
                  'w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-left text-[13px] font-semibold transition-colors',
                  opt.disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer',
                  isActive && !opt.disabled ? 'bg-white/[0.08]' : '',
                  isSel ? 'text-ox-bright' : 'text-ox-text hover:text-ox-bright',
                ].join(' ')}
              >
                <span className={`flex-1 min-w-0 truncate ${capitalize ? 'capitalize' : ''}`}>
                  {opt.label}
                </span>
                {isSel && <FaCheck size={11} className="shrink-0 text-ox-bright" />}
              </button>
            );
          })}
        </div>,
        document.body,
      )}
    </>
  );
}
