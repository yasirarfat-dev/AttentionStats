import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import NativeDiary from '../../platform/specs/NativeDiary';
import {
  parseProtection,
  parseProtectableApps,
  type ProtectionSnapshot,
  type ProtectableApp,
} from '../../platform/protectionStatus';

// Native calls share one serial queue that can be busy with a diary snapshot, so a
// newly opened protection screen starts from the latest result any screen received.
// Saves stay revision-checked natively, so an older starting value cannot overwrite.
let latestSnapshot: ProtectionSnapshot | null = null;
let latestApps: ProtectableApp[] = [];

export function useSchedules(loadCatalog = true) {
  const [snapshot, setShown] = useState<ProtectionSnapshot | null>(
    () => latestSnapshot,
  );
  const [apps, setAppsShown] = useState<ProtectableApp[]>(() => latestApps);
  const [error, setError] = useState<string | null>(null);
  // The first load starts on mount, so controls begin disabled instead of flashing.
  const [busy, setBusy] = useState(() => !!NativeDiary);
  const setSnapshot = useCallback((value: ProtectionSnapshot) => {
    latestSnapshot = value;
    setShown(value);
  }, []);
  const setApps = useCallback((value: ProtectableApp[]) => {
    latestApps = value;
    setAppsShown(value);
  }, []);
  const alive = useRef(true);
  const pending = useRef(false);
  const generation = useRef(0);
  const refresh = useCallback(
    async (catalog = true) => {
      if (!NativeDiary || pending.current) return;
      const request = ++generation.current;
      setBusy(true);
      try {
        const [raw, installed] = await Promise.all([
          NativeDiary.getAppSchedules(),
          catalog ? NativeDiary.getProtectableApps() : Promise.resolve(null),
        ]);
        const value = parseProtection(raw);
        const choices =
          installed === null ? null : parseProtectableApps(installed);
        if (alive.current && request === generation.current) {
          setSnapshot(value);
          if (choices) setApps(choices);
          setError(null);
        }
      } catch {
        if (alive.current && request === generation.current)
          setError('Could not load schedules. Saved rules are unchanged.');
      } finally {
        if (alive.current && request === generation.current) setBusy(false);
      }
    },
    [setApps, setSnapshot],
  );
  useEffect(() => {
    alive.current = true;
    void refresh(loadCatalog);
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') void refresh(loadCatalog);
    });
    return () => {
      alive.current = false;
      generation.current++;
      listener.remove();
    };
  }, [loadCatalog, refresh]);
  async function save(
    next: ProtectionSnapshot,
    expectedRevision = next.revision,
  ) {
    if (!NativeDiary || pending.current) return false;
    pending.current = true;
    generation.current++;
    setBusy(true);
    try {
      const document = JSON.stringify({
        groups: next.groups,
        windows: next.windows,
      });
      const value = parseProtection(
        await NativeDiary.saveAppSchedules(document, expectedRevision),
      );
      if (alive.current) {
        setSnapshot(value);
        setError(null);
      }
      return true;
    } catch {
      if (alive.current)
        setError(
          'Could not save. Schedules may have changed. Your draft is kept; return and refresh before trying again.',
        );
      return false;
    } finally {
      pending.current = false;
      if (alive.current) setBusy(false);
    }
  }
  async function focus(
    packages: string[] | null,
    minutes = 25,
    expected = snapshot?.revision,
    allowOnly = false,
  ) {
    if (!NativeDiary || pending.current || !snapshot || !expected) return false;
    pending.current = true;
    generation.current++;
    setBusy(true);
    try {
      const raw = packages
        ? await NativeDiary.startFocusMode(
            packages,
            minutes,
            expected,
            allowOnly,
          )
        : await NativeDiary.stopFocus(snapshot.focus?.id ?? '', expected);
      if (alive.current) {
        setSnapshot(parseProtection(raw));
        setError(null);
      }
      return true;
    } catch {
      if (alive.current)
        setError(
          'Could not change focus. Refresh to check the current session before trying again.',
        );
      return false;
    } finally {
      pending.current = false;
      if (alive.current) setBusy(false);
    }
  }
  return { snapshot, apps, busy, error, refresh, save, focus };
}
