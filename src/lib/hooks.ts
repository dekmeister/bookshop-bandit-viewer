import { useEffect, useRef, useState } from 'preact/hooks';

export function useMedia(query: string): boolean {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}

/**
 * Phone keyboard handling. iOS Safari doesn't resize the layout viewport when
 * the on-screen keyboard opens, so measure it with visualViewport: `--kb` is
 * the keyboard's height over the layout viewport (0 where the browser resizes
 * instead) and `.kb-open` hides the tab bar so the dock rides above the keys.
 */
export function useKeyboardInset(enabled: boolean): void {
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    if (!enabled || !vv) {
      root.classList.remove('kb-open');
      root.style.setProperty('--kb', '0px');
      return;
    }
    let full = window.innerHeight;
    const update = () => {
      full = Math.max(full, window.innerHeight);
      const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      const typing = document.activeElement instanceof HTMLInputElement;
      const open = typing && (kb > 120 || vv.height < full - 120);
      root.style.setProperty('--kb', `${Math.round(kb)}px`);
      root.classList.toggle('kb-open', open);
    };
    const reset = () => {
      full = window.innerHeight;
      update();
    };
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    window.addEventListener('orientationchange', reset);
    document.addEventListener('focusin', update);
    document.addEventListener('focusout', update);
    update();
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      window.removeEventListener('orientationchange', reset);
      document.removeEventListener('focusin', update);
      document.removeEventListener('focusout', update);
      root.classList.remove('kb-open');
    };
  }, [enabled]);
}

/** A value that follows `value` but changes at most once per `ms`. */
export function useThrottled<T>(value: T, ms: number): T {
  const [out, setOut] = useState(value);
  const last = useRef(0);
  useEffect(() => {
    const wait = Math.max(0, last.current + ms - Date.now());
    const t = setTimeout(() => {
      last.current = Date.now();
      setOut(value);
    }, wait);
    return () => clearTimeout(t);
  }, [value, ms]);
  return out;
}

export function usePrefersReducedMotion(): boolean {
  return useMedia('(prefers-reduced-motion: reduce)');
}
