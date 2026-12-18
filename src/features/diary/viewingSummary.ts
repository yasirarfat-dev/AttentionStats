import type { DiarySnapshot } from '../../platform/diaryStatus';
import { reelsSourceKeys } from '../../platform/reelsSources';

/** Source facts repeat on regional package rows. Sum each source once per day. */
export function viewingSummary(days: DiarySnapshot['days']) {
  const apps = days.flatMap(day => {
    const seen = new Set<string>();
    return day.apps.filter(app => {
      if (app.social === null || seen.has(app.social)) return false;
      seen.add(app.social);
      return true;
    });
  });
  const sum = (
    key:
      | 'photoCount'
      | 'adCount'
      | 'watchCount'
      | 'completionCount'
      | 'measuredVideoCount'
      | 'playerVideoCount'
      | 'playbackMs'
      | 'watchedMs',
    rows = apps,
  ): string | null => {
    const known = rows.map(app => app[key]).filter(value => value !== null);
    return known.length
      ? known.reduce((total, value) => total + BigInt(value), 0n).toString()
      : null;
  };
  const watches = sum('watchCount');
  const visits = sum('measuredVideoCount');
  const playbackMs = sum('playbackMs');
  const hasVisitDenominator = visits !== null && BigInt(visits) > 0n;
  const watchRate =
    hasVisitDenominator &&
    watches !== null &&
    BigInt(watches) <= BigInt(visits) &&
    apps.every(
      app => (app.watchCount === null) === (app.measuredVideoCount === null),
    )
      ? Number(watches) / Number(visits)
      : null;
  // The average watch covers only videos watched for 3 seconds or more, not every
  // video that passed on screen: a quick swipe past is an encounter, not a watch.
  const watchedMs = sum('watchedMs');
  const averagePlaybackMs =
    watches !== null &&
    BigInt(watches) > 0n &&
    watchedMs !== null &&
    apps.every(app => (app.watchedMs === null) === (app.watchCount === null))
      ? Number(BigInt(watchedMs) / BigInt(watches))
      : null;

  return {
    photos: sum('photoCount'),
    ads: sum('adCount'),
    watches,
    completions: sum('completionCount'),
    visits,
    /** Visits timed by the player; the rest use time on screen (ADR-153). */
    playerVisits: sum('playerVideoCount'),
    playbackMs,
    watchRate,
    averagePlaybackMs,
    playbackBySource: reelsSourceKeys.flatMap(key => {
      const rows = apps.filter(app => app.social === key);
      const duration = sum('playbackMs', rows);
      const measured = sum('measuredVideoCount', rows);
      const watched = sum('watchCount', rows);
      const player = sum('playerVideoCount', rows);
      return duration === null && measured === null && watched === null
        ? []
        : [{ key, duration, measured, watched, player }];
    }),
  };
}
