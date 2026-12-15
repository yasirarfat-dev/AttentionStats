import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useLanguage } from '../../localization/LanguageContext';
import { messages } from '../../localization/catalog';
import NativeDiary from '../../platform/specs/NativeDiary';
import type { ReelsSourceKey } from '../../platform/reelsSources';
import {
  parseDiarySnapshot,
  type DiarySnapshot,
} from '../../platform/diaryStatus';
import {
  cachedDiary,
  diaryGeneration,
  rememberDiary,
} from './diarySnapshotCache';

type DiaryError = 'diaryRefreshError' | 'diaryBusyError' | 'diarySaveError';

export function useDiary(days: 1 | 7 | 30 | 31 = 1, enabled = true) {
  const { language } = useLanguage();
  const [snapshot, setShown] = useState<DiarySnapshot | null>(() =>
    cachedDiary(days),
  );
  const setSnapshot = useCallback(
    (value: DiarySnapshot, started: number) => {
      rememberDiary(days, value, started);
      setShown(value);
    },
    [days],
  );
  const [errorKey, setError] = useState<DiaryError | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const live = useRef(true);
  const focused = useIsFocused();
  const latestDays = useRef(days);
  latestDays.current = days;
  const refreshAgain = useRef(false);
  const latestRefresh = useRef<() => Promise<void>>(async () => {});
  const refresh = useCallback(async () => {
    if (!enabled || !NativeDiary || AppState.currentState !== 'active') return;
    if (pending.current) {
      refreshAgain.current = true;
      return;
    }
    pending.current = true;
    setBusy(true);
    const started = diaryGeneration();
    try {
      const value = parseDiarySnapshot(await NativeDiary.getSnapshot(days));
      if (live.current && latestDays.current === days) {
        setSnapshot(value, started);
        setError(null);
      }
    } catch {
      if (live.current && latestDays.current === days)
        setError('diaryRefreshError');
    } finally {
      pending.current = false;
      if (live.current) setBusy(false);
      if (live.current && refreshAgain.current) {
        refreshAgain.current = false;
        void latestRefresh.current();
      }
    }
  }, [days, enabled, setSnapshot]);
  latestRefresh.current = refresh;
  useEffect(() => {
    setShown(cachedDiary(days));
    setError(null);
  }, [days]);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  useEffect(() => {
    if (!focused || !enabled) return;
    refresh();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    const timer = setInterval(refresh, 10_000);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, [enabled, focused, refresh]);
  async function configure(
    action:
      | 'usage'
      | 'reminder'
      | 'onboarding'
      | 'ads'
      | 'break'
      | 'playback'
      | 'photos'
      | 'budget'
      | `block.${ReelsSourceKey}`,
    enabled: boolean,
    count = snapshot?.reminderCount ?? 30,
    minutes = snapshot?.reminderMinutes ?? 15,
    expectedRevision?: string,
  ) {
    if (!NativeDiary || !snapshot) return false;
    if (pending.current) {
      setError('diaryBusyError');
      return false;
    }
    pending.current = true;
    setBusy(true);
    const started = diaryGeneration();
    try {
      // Separate Settings cards can hold different revisions. Read a fresh base
      // for independent switches; reminder drafts retain their conflict check.
      const current =
        expectedRevision !== undefined
          ? { ...snapshot, revision: expectedRevision }
          : action === 'reminder'
            ? snapshot
            : parseDiarySnapshot(await NativeDiary.getSnapshot(1));
      const saved = parseDiarySnapshot(
        await NativeDiary.configure(
          action,
          enabled,
          count,
          minutes,
          current.revision,
        ),
      );
      const value =
        days === 1
          ? saved
          : parseDiarySnapshot(await NativeDiary.getSnapshot(days));
      if (live.current) {
        setSnapshot(value, started);
        setError(null);
      }
      return true;
    } catch {
      if (live.current) setError('diarySaveError');
      return false;
    } finally {
      pending.current = false;
      if (live.current) setBusy(false);
      if (live.current && refreshAgain.current) {
        refreshAgain.current = false;
        void latestRefresh.current();
      }
    }
  }
  return {
    snapshot,
    error: errorKey ? messages(language)[errorKey] : null,
    busy,
    refresh,
    configure,
    native: NativeDiary,
  };
}
