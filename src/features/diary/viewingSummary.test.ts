import type { DiaryApp, DiarySnapshot } from '../../platform/diaryStatus';
import { viewingSummary } from './viewingSummary';

const app = (overrides: Partial<DiaryApp> = {}): DiaryApp => ({
  packageName: 'com.example.player',
  name: 'Synthetic player',
  social: 'instagram',
  appMs: null,
  appOpens: null,
  reelsMs: null,
  reelsCount: '1',
  videoCount: '1',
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
const day = (apps: DiaryApp[]): DiarySnapshot['days'][number] => ({
  day: '2026-11-15',
  apps,
  hours: Array(24).fill('0'),
  interventions: {},
});

test('no observation stays unknown, independently for each playback metric', () => {
  expect(viewingSummary([])).toEqual({
    photos: null,
    ads: null,
    watches: null,
    completions: null,
    visits: null,
    playerVisits: null,
    playbackMs: null,
    averagePlaybackMs: null,
    watchRate: null,
    playbackBySource: [],
  });
  expect(
    viewingSummary([day([app({ measuredVideoCount: '1', playbackMs: '0' })])]),
  ).toMatchObject({
    photos: '0',
    ads: '0',
    watches: null,
    completions: null,
    visits: '1',
    playbackMs: '0',
  });
});

test('native measured zero remains zero and recorded watches/completions remain exact', () => {
  expect(
    viewingSummary([
      day([
        app({
          measuredVideoCount: '1',
          playbackMs: '0',
          watchCount: '0',
          completionCount: '0',
        }),
      ]),
    ]),
  ).toMatchObject({ watches: '0', completions: '0', playbackMs: '0' });
  const measured = app({
    measuredVideoCount: '2',
    playbackMs: '12345',
    watchCount: '1',
    completionCount: '1',
  });
  expect(viewingSummary([day([measured]), day([measured])])).toMatchObject({
    visits: '4',
    playbackMs: '24690',
    watches: '2',
    completions: '2',
  });
});

test('source metrics count once per day across regional packages and ignore non-social rows', () => {
  const measured = app({
    photoCount: '2',
    adCount: '1',
    measuredVideoCount: '1',
    playbackMs: '4000',
    watchCount: '1',
    watchedMs: '4000',
    completionCount: '1',
  });
  expect(
    viewingSummary([
      day([
        measured,
        { ...measured, packageName: 'com.example.regional' },
        app({ social: null, watchCount: '99' }),
      ]),
    ]),
  ).toEqual({
    photos: '2',
    ads: '1',
    watches: '1',
    completions: '1',
    visits: '1',
    playerVisits: null,
    playbackMs: '4000',
    averagePlaybackMs: 4000,
    watchRate: 1,
    playbackBySource: [
      {
        key: 'instagram',
        duration: '4000',
        measured: '1',
        watched: '1',
        player: null,
      },
    ],
  });
});

test('known partial playback is preserved alongside missing sources without inventing zero', () => {
  expect(
    viewingSummary([
      day([
        app({ watchCount: '9007199254740993' }),
        app({
          social: 'youtube',
          packageName: 'com.example.other',
          watchCount: '2',
        }),
        app({ social: 'facebook', packageName: 'com.example.unknown' }),
      ]),
    ]),
  ).toMatchObject({
    watches: '9007199254740995',
    completions: null,
    playbackMs: null,
    averagePlaybackMs: null,
    watchRate: null,
  });
});

test('rates are weighted by measured visits and exclude sources without evidence', () => {
  const source1 = app({
    watchCount: '1',
    playbackMs: '6000',
    watchedMs: '5000',
    measuredVideoCount: '2',
  });
  const source2 = app({
    social: 'youtube',
    watchCount: '2',
    playbackMs: '18000',
    watchedMs: '13000',
    measuredVideoCount: '6',
  });
  expect(
    viewingSummary([day([source1, source2, app({ social: 'facebook' })])]),
  ).toMatchObject({
    watches: '3',
    visits: '8',
    // 18 s across the three 3-second watches; the five quick visits do not lower it.
    averagePlaybackMs: 6000,
    watchRate: 0.375,
    playbackBySource: [
      { key: 'instagram', duration: '6000', measured: '2', watched: '1' },
      { key: 'youtube', duration: '18000', measured: '6', watched: '2' },
    ],
  });
});

test('values from unmatched samples cannot make a watch rate or average', () => {
  expect(
    viewingSummary([
      day([
        app({ watchCount: '2', playbackMs: '10000' }),
        app({ social: 'youtube', measuredVideoCount: '4' }),
      ]),
    ]),
  ).toMatchObject({ watchRate: null, averagePlaybackMs: null });
});

test('player-timed visits are reported per source beside on-screen estimates (ADR-153)', () => {
  const summary = viewingSummary([
    day([
      app({
        measuredVideoCount: '3',
        playerVideoCount: '2',
        playbackMs: '15000',
        watchCount: '2',
        watchedMs: '14000',
        completionCount: '1',
      }),
      app({
        social: 'facebook',
        packageName: 'com.example.facebook',
        measuredVideoCount: '2',
        playerVideoCount: '0',
        playbackMs: '8000',
        watchCount: '1',
        watchedMs: '7000',
        completionCount: null,
      }),
    ]),
  ]);
  expect(summary).toMatchObject({
    visits: '5',
    playerVisits: '2',
    playbackMs: '23000',
    watches: '3',
    completions: '1',
    averagePlaybackMs: 7000,
    watchRate: 0.6,
  });
  expect(summary.playbackBySource.map(row => [row.key, row.player])).toEqual([
    ['instagram', '2'],
    ['facebook', '0'],
  ]);
});

test('the average watch leaves out quick swipes past and needs a matching watch count', () => {
  // 10 visits: 2 watched for 3 s or more (12 s together), 8 swiped past within a second.
  const swiped = app({
    measuredVideoCount: '10',
    playbackMs: '16000',
    watchCount: '2',
    watchedMs: '12000',
  });
  expect(viewingSummary([day([swiped])]).averagePlaybackMs).toBe(6000);
  expect(
    viewingSummary([day([{ ...swiped, watchCount: '0', watchedMs: '0' }])])
      .averagePlaybackMs,
  ).toBeNull();
  expect(
    viewingSummary([day([{ ...swiped, watchedMs: null }])]).averagePlaybackMs,
  ).toBeNull();
});
