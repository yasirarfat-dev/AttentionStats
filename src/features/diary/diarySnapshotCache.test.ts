import type { DiarySnapshot } from '../../platform/diaryStatus';
import {
  cachedDiary,
  clearDiaryCache,
  diaryGeneration,
  rememberDiary,
} from './diarySnapshotCache';

const snapshot = (revision: string) => ({ revision }) as DiarySnapshot;

beforeEach(() => clearDiaryCache());

test('a snapshot one screen loaded is the starting value for another screen of the same range', () => {
  rememberDiary(1, snapshot('today'), diaryGeneration());
  expect(cachedDiary(1)).toEqual({ revision: 'today' });
  expect(cachedDiary(7)).toBeNull();
});

test('clearing forgets snapshots and a request started before the clear never repopulates', () => {
  const started = diaryGeneration();
  rememberDiary(1, snapshot('before'), started);
  clearDiaryCache();
  expect(cachedDiary(1)).toBeNull();
  rememberDiary(1, snapshot('late pre-erase'), started);
  expect(cachedDiary(1)).toBeNull();
  rememberDiary(1, snapshot('after'), diaryGeneration());
  expect(cachedDiary(1)).toEqual({ revision: 'after' });
});
