import { sumCounts } from '../../ui/format';
import { shiftDate } from './dateRange';
import { historySummary, type HistoryDay } from './historySummary';

export const DEFAULT_WEEK_START = 1; // Monday in the JavaScript Sunday=0 convention.

/** Last completed week, using the native history's local civil date. */
export function reflectionWeeks(today: string, weekStart = DEFAULT_WEEK_START) {
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
  const end = shiftDate(today, -((weekday - weekStart + 7) % 7) - 1);
  return {
    current: { start: shiftDate(end, -6), end },
    previous: { start: shiftDate(end, -13), end: shiftDate(end, -7) },
  };
}

export function weeklyReflection(
  days: HistoryDay[],
  today: string,
  weekStart = DEFAULT_WEEK_START,
) {
  const weeks = reflectionWeeks(today, weekStart);
  const byDate = new Map(days.map(day => [day.day, day]));
  const select = (start: string) =>
    Array.from({ length: 7 }, (_, index) =>
      byDate.get(shiftDate(start, index)),
    ).filter(day => day !== undefined);
  const summarize = (start: string, end: string, selected = select(start)) => ({
    start,
    end,
    ...historySummary(selected),
    available: selected.length === 7,
  });
  const daily = (selected: HistoryDay[]) =>
    selected.map(day => ({
      date: day.day,
      videos: historySummary([day]).videos,
    }));
  const selected = select(weeks.current.start);
  const latest = summarize(weeks.current.start, weeks.current.end, selected);
  const previousDays = select(weeks.previous.start);
  const previous = {
    ...summarize(weeks.previous.start, weeks.previous.end, previousDays),
    daily: daily(previousDays),
  };
  const top = maxCount(latest.sources.map(source => source.videos));
  const topSources = latest.sources
    .filter(source => top !== '0' && source.videos === top)
    .map(source => source.key);
  const hours = Array.from({ length: 24 }, (_, hour) =>
    sumCounts(selected.map(day => day.hours[hour] ?? '0')),
  );
  const peak = maxCount(hours);
  const peakHours = hours.flatMap((count, hour) =>
    peak !== '0' && count === peak ? [hour] : [],
  );
  const current = {
    ...latest,
    daily: daily(selected),
    topSources,
    peakHours,
    peak,
  };
  const trend = [
    current,
    previous,
    ...[14, 21].map(offset =>
      summarize(
        shiftDate(current.start, -offset),
        shiftDate(current.end, -offset),
      ),
    ),
  ]
    .filter(week => week.available)
    .map(({ start, end, videos }) => ({ start, end, videos }));
  // Calendar availability is not collection coverage. Compare recorded facts
  // only when both whole calendar weeks are present, never an install fragment.
  const difference =
    current.available && previous.available
      ? (BigInt(current.videos) - BigInt(previous.videos)).toString()
      : null;
  return { current, previous, difference, trend };
}

export function maxCount(counts: string[]) {
  return counts.reduce(
    (highest, count) => (BigInt(count) > BigInt(highest) ? count : highest),
    '0',
  );
}
