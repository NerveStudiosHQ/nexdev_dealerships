import { MutableRefObject, useEffect, useRef } from 'react';
import { noop } from '../utils/misc';

/**
 * The Lua resource sends NUI messages as flat objects:
 *   SendNUIMessage({ action = 'setLocales', locales = {...} })
 *   SendNUIMessage({ action = 'openMenu',   vehicles = {...} })
 *
 * The hook hands the entire message (minus `action`) to the handler so
 * components can pluck the keys they need.
 */
export function useNuiEvent<T = any>(action: string, handler: (data: T) => void) {
  const saved: MutableRefObject<(d: T) => void> = useRef(noop);

  useEffect(() => {
    saved.current = handler;
  }, [handler]);

  useEffect(() => {
    const listener = (event: MessageEvent<any>) => {
      const payload = event.data;
      if (!payload || payload.action !== action) return;
      saved.current(payload as T);
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, [action]);
}
