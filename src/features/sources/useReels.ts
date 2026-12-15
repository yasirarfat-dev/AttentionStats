import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import {
  NativeReels,
  NOTICE_REVISION,
  parseReelsSnapshot,
  type ReelsSnapshot,
  type ReelsSourceKey,
} from '../../platform';

// Native calls share one serial queue, so a status request can wait behind a slow diary
// snapshot. Screens start from the latest status any screen received; native work is
// ordered, so a later result never predates the one it replaces.
let latest: ReelsSnapshot | null = null;

/** The latest counting status any screen received, or null before the first. */
export function cachedReels() {
  return latest;
}

/** Live counting state plus every counting-related action, revision-checked natively. */
export function useReels(poll = 5_000) {
  const [snapshot, setShown] = useState<ReelsSnapshot | null>(cachedReels);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const live = useRef(true);
  const focused = useIsFocused();
  const setSnapshot = useCallback((value: ReelsSnapshot) => {
    latest = value;
    setShown(value);
  }, []);

  const refresh = useCallback(async () => {
    if (!NativeReels) return;
    try {
      const value = parseReelsSnapshot(await NativeReels.getSnapshot());
      if (live.current) {
        setSnapshot(value);
        setError(null);
      }
    } catch {
      if (live.current) setError('Counting status is unavailable right now.');
    }
  }, [setSnapshot]);

  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  useEffect(() => {
    if (!focused) return;
    refresh();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    const timer = setInterval(refresh, poll);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, [focused, refresh, poll]);

  const run = useCallback(
    async (operation: (revision: string) => Promise<string>) => {
      if (!NativeReels) return false;
      setBusy(true);
      try {
        const current = parseReelsSnapshot(await NativeReels.getSnapshot());
        const value = parseReelsSnapshot(await operation(current.revision));
        if (live.current) {
          setSnapshot(value);
          setError(null);
        }
        return true;
      } catch {
        if (live.current)
          setError('Could not save that change. Please try again.');
        return false;
      } finally {
        if (live.current) setBusy(false);
      }
    },
    [setSnapshot],
  );

  const native = NativeReels;
  return {
    snapshot,
    error,
    busy,
    refresh,
    enableAll: (enabled: boolean) =>
      run(revision => native!.configureAll(enabled, NOTICE_REVISION, revision)),
    setSource: (app: ReelsSourceKey, enabled: boolean) =>
      run(revision =>
        native!.configure(app, enabled, NOTICE_REVISION, revision),
      ),
    setOverlay: (enabled: boolean) =>
      run(revision => native!.setOverlay(enabled, revision)),
    setAppearance: (showIcons: boolean, allAppsToday: boolean) =>
      run(revision =>
        native!.setCounterAppearance(showIcons, allAppsToday, revision),
      ),
    setPaused: (paused: boolean) =>
      run(revision => native!.setPaused(paused, revision)),
    deleteAll: () => run(revision => native!.deleteHistory(revision)),
    openAccessibility: () => native?.openAccessibilitySettings(),
    openApp: (app: ReelsSourceKey) => native?.openTarget(app),
  };
}
