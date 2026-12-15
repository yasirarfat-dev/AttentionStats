import type { DiarySnapshot } from '../../platform/diaryStatus';

// The native snapshot collects usage events first and can take seconds. Screens share
// the latest snapshot per range, so a newly focused screen starts from known values
// while its own refresh runs instead of showing placeholder states.
const latest = new Map<number, DiarySnapshot>();
let generation = 0;

/** Read before a request starts; pass it back to `rememberDiary`. */
export function diaryGeneration() {
  return generation;
}

export function cachedDiary(days: number) {
  return latest.get(days) ?? null;
}

/** Stores a snapshot unless the cache was cleared after its request started. */
export function rememberDiary(
  days: number,
  value: DiarySnapshot,
  started: number,
) {
  if (started === generation) latest.set(days, value);
}

/** Forgets shared snapshots, for example after history is deleted. */
export function clearDiaryCache() {
  latest.clear();
  generation += 1;
}
