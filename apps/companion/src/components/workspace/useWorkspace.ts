import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DEFAULT_PREFS, WORKSPACE_KEY, parseWorkspacePreferences, type WorkspacePreferences } from '../../engine/workspaceLayout';

export function useWorkspacePreferences() {
  const [preferences, setPreferences] = useState<WorkspacePreferences>(() => {
    try { return parseWorkspacePreferences(localStorage.getItem(WORKSPACE_KEY)); }
    catch { return DEFAULT_PREFS; }
  });
  useEffect(() => {
    try { localStorage.setItem(WORKSPACE_KEY, JSON.stringify(preferences)); }
    catch { /* Private browsing or storage denial must not disable Adventure. */ }
  }, [preferences]);
  return [preferences, setPreferences] as const;
}

export function useWorkspaceWidth() {
  const ref = useRef<HTMLDivElement>(null);
  // Actual measurement supersedes the initial viewport estimate before painting.
  const [width, setWidth] = useState(() => typeof window === 'undefined' ? 1024 : window.innerWidth);
  const [segmented, setSegmented] = useState(false);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => {
      const measured = node.getBoundingClientRect().width;
      setWidth(measured > 0 ? measured : window.innerWidth);
    };
    const query = typeof window.matchMedia === 'function' ? window.matchMedia('(horizontal-viewport-segments: 2)') : null;
    const posture = () => { setSegmented(query?.matches ?? false); measure(); };
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(node);
    window.addEventListener('resize', posture);
    query?.addEventListener?.('change', posture);
    posture();
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', posture);
      query?.removeEventListener?.('change', posture);
    };
  }, []);
  return { ref, width, segmented };
}
