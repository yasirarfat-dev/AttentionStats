import { sumCounts } from '../../ui/format';
import { shiftDate } from './dateRange';
import { historySummary, type HistoryDay } from './historySummary';

/** Last completed Monday–Sunday, using the native history's local civil date. */
export function reflectionWeeks(today: string) {
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
  const end = shiftDate(today, -((weekday + 6) % 7) - 1);
  return {
    current: { start: shiftDate(end, -6), end },
    previous: { start: shiftDate(end, -13), end: shiftDate(end, -7) },
  };
}

export function weeklyReflection(days: HistoryDay[], today: string) {
  const weeks = reflectionWeeks(today);
  const summarize = (period: { start: string; end: string }) => {
    const selected = days.filter(
      day => day.day >= period.start && day.day <= period.end,
    );
    const available = Array.from({ length: 7 }, (_, index) =>
      shiftDate(period.start, index),
    ).every(date => selected.some(day => day.day === date));
    const summary = historySummary(selected);
    const ranked = [...summary.sources].sort((a, b) =>
      BigInt(a.videos) === BigInt(b.videos)
        ? 0
        : BigInt(a.videos) > BigInt(b.videos)
          ? -1
          : 1,
    );
    const highest = ranked[0];
    const topSources =
      highest && BigInt(highest.videos) > 0n
        ? ranked
            .filter(source => source.videos === highest.videos)
            .map(source => source.key)
        : [];
    const hours = Array.from({ length: 24 }, (_, hour) =>
      sumCounts(selected.map(day => day.hours[hour] ?? '0')),
    );
    const peak = hours.reduce(
      (highest, count) => (BigInt(count) > BigInt(highest) ? count : highest),
      '0',
    );
    const peakHours =
      BigInt(peak) > 0n
        ? hours.flatMap((count, hour) => (count === peak ? [hour] : []))
        : [];
    return { ...period, ...summary, available, topSources, peakHours, peak };
  };
  const current = summarize(weeks.current);
  const previous = summarize(weeks.previous);
  // Calendar availability is not collection coverage. Compare recorded facts
  // only when both whole calendar weeks are present, never an install fragment.
  const difference =
    current.available && previous.available
      ? (BigInt(current.videos) - BigInt(previous.videos)).toString()
      : null;
  return { current, previous, difference };
}
