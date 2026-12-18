import type { DiaryApp } from '../../platform/diaryStatus';
import { shiftDate } from './dateRange';
import type { HistoryDay } from './historySummary';
import { reflectionWeeks, weeklyReflection } from './weeklyReflection';

const app = (overrides: Partial<DiaryApp> = {}): DiaryApp => ({
  packageName: 'com.example.player',
  name: 'Example',
  social: 'instagram',
  appMs: null,
  appOpens: null,
  reelsMs: null,
  reelsCount: '0',
  videoCount: '0',
  adCount: '0',
  photoCount: '0',
  revisitCount: '0',
  measuredVideoCount: null,
  playbackMs: null,
  watchCount: null,
  watchedMs: null,
  completionCount: null,
  playerVideoCount: null,
  ...overrides,
});
const day = (
  date: string,
  apps: DiaryApp[] = [],
  hour = 0,
  count = '0',
): HistoryDay => ({
  day: date,
  apps,
  hours: Array.from({ length: 24 }, (_, index) =>
    index === hour ? count : '0',
  ),
  interventions: {},
});
const fortnight = () =>
  Array.from({ length: 14 }, (_, index) => day(shiftDate('2026-11-09', index)));

test.each([
  ['2026-11-23', '2026-11-16', '2026-11-22'], // Monday
  ['2026-11-29', '2026-11-16', '2026-11-22'], // Sunday is still in progress
  ['2026-11-30', '2026-11-23', '2026-11-29'],
  ['2027-01-01', '2026-12-21', '2026-12-27'],
  ['2026-03-09', '2026-03-02', '2026-03-08'], // DST boundary is civil-day arithmetic
])('completed weeks for %s exclude the current week', (today, start, end) => {
  expect(reflectionWeeks(today).current).toEqual({ start, end });
  expect(reflectionWeeks(today).previous.end).toBe(shiftDate(start, -1));
});

test('completed weeks respect the selected first weekday and exclude the current day', () => {
  expect(reflectionWeeks('2026-11-28', 6).current).toEqual({
    start: '2026-11-21',
    end: '2026-11-27',
  });
  expect(reflectionWeeks('2026-11-29', 0).current).toEqual({
    start: '2026-11-22',
    end: '2026-11-28',
  });
  const days = Array.from({ length: 28 }, (_, index) =>
    day(shiftDate('2026-10-31', index), [
      app({ videoCount: String(index + 1) }),
    ]),
  );
  const summary = weeklyReflection(days.reverse(), '2026-11-28', 6);
  expect(summary.current.daily.at(0)).toEqual({
    date: '2026-11-21',
    videos: '22',
  });
  expect(summary.previous.daily.at(0)).toEqual({
    date: '2026-11-14',
    videos: '15',
  });
  expect(summary.trend.map(week => week.videos)).toEqual([
    '175',
    '126',
    '77',
    '28',
  ]);
  const gap = weeklyReflection(
    days.filter(item => item.day !== '2026-11-19'),
    '2026-11-28',
    6,
  );
  expect(gap.previous.available).toBe(false);
  expect(gap.difference).toBeNull();
  expect(gap.trend.map(week => week.videos)).toEqual(['175', '77', '28']);
});

test('comparison excludes current-week and older facts, preserving exact counts', () => {
  const days = fortnight();
  days[0]!.apps = [app({ videoCount: '9007199254740993' })];
  days[7]!.apps = [app({ videoCount: '9007199254740995' })];
  days.push(day('2026-11-23', [app({ videoCount: '999' })]));
  days.unshift(day('2026-11-08', [app({ videoCount: '999' })]));
  const result = weeklyReflection(days.reverse(), '2026-11-23');
  expect(result.current.videos).toBe('9007199254740995');
  expect(result.previous.videos).toBe('9007199254740993');
  expect(result.difference).toBe('2');
});

test('partial install weeks and missing dates cannot produce a comparison', () => {
  const days = fortnight();
  expect(weeklyReflection(days.slice(1), '2026-11-23')).toMatchObject({
    current: { available: true },
    previous: { available: false },
    difference: null,
  });
  expect(
    weeklyReflection(
      days.filter(item => item.day !== '2026-11-18'),
      '2026-11-23',
    ),
  ).toMatchObject({ current: { available: false }, difference: null });
  expect(weeklyReflection([], '2026-11-23').difference).toBeNull();
});

test('unknown surface time stays unknown, recorded zero stays zero', () => {
  const days = fortnight();
  days[7]!.apps = [app()];
  expect(weeklyReflection(days, '2026-11-23').current.reelsMs).toBeNull();
  days[7]!.apps = [app({ reelsMs: '0' })];
  expect(weeklyReflection(days, '2026-11-23').current.reelsMs).toBe('0');
});

test('regional package copies count once and tied sources and hours remain ties', () => {
  const days = fortnight();
  days[7] = day(
    '2026-11-16',
    [
      app({ videoCount: '12', reelsMs: '1000' }),
      app({
        packageName: 'com.example.regional',
        videoCount: '12',
        reelsMs: '1000',
      }),
      app({
        packageName: 'com.example.youtube',
        social: 'youtube',
        videoCount: '12',
      }),
    ],
    14,
    '9007199254740993',
  );
  days[8] = day('2026-11-17', [], 19, '9007199254740993');
  const current = weeklyReflection(days, '2026-11-23').current;
  expect(current.videos).toBe('24');
  expect(current.reelsMs).toBe('1000');
  expect(current.topSources).toEqual(['instagram', 'youtube']);
  expect(current.peakHours).toEqual([14, 19]);
  expect(current.peak).toBe('9007199254740993');
});

test('empty saved observations have no invented leading app or peak hour', () => {
  const result = weeklyReflection(fortnight(), '2026-11-23');
  expect(result.current.topSources).toEqual([]);
  expect(result.current.peakHours).toEqual([]);
  expect(result.difference).toBe('0');
});

test('a decrease is a signed recorded-count difference, including a previous zero', () => {
  const days = fortnight();
  days[0]!.apps = [app({ videoCount: '10' })];
  expect(weeklyReflection(days, '2026-11-23').difference).toBe('-10');
  days[0]!.apps = [];
  days[7]!.apps = [app({ videoCount: '7' })];
  expect(weeklyReflection(days, '2026-11-23').difference).toBe('7');
});
