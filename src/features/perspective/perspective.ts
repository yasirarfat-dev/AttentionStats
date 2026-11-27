import type { IconName } from '../../ui/Icon';
import { activityCatalogs } from './catalogs';
import { activities, books, landmarks } from './catalogs/references.json';

export type Perspective = {
  key: string;
  icon: IconName;
  text: string;
  detail?: string;
  accessibilityLabel: string;
};

export const WORDS_PER_MINUTE = 250;
const WORDS_PER_PAGE = 275;
export const SWIPE_CM = 11;
const booksBySize = [...books].sort((a, b) => b.words - a.words);
const landmarksBySize = [...landmarks].sort((a, b) => b.metres - a.metres);

export function quantity(q: number): string {
  if (q < 0.3) return 'a quarter of';
  if (q < 0.4) return 'a third of';
  if (q < 0.6) return 'half';
  if (q < 0.85) return 'three quarters of';
  if (q < 1.15) return '1';
  if (q < 10) return String(Math.round(q * 10) / 10);
  return Math.round(q).toLocaleString('en-US');
}

function integer(n: number): string {
  return n.toLocaleString('en-US', { maximumFractionDigits: 0 });
}

/** Stable across renders and independent of the device's random state. */
function randomIndex(seed: number) {
  let state = seed | 0;
  return (length: number) => {
    // Mulberry32 mixes nearby civil-day seeds before choosing a catalog entry.
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed);
    return Math.floor((((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32) * length);
  };
}

export function achievements(
  ms: number,
  count: number,
  seed: number,
): Perspective[] {
  if (
    !Number.isFinite(ms) ||
    ms < 300_000 ||
    !Number.isFinite(count) ||
    count < 1
  )
    return [];
  const minutes = ms / 60_000;
  const pick = randomIndex(seed);
  const line = (key: string, icon: IconName, text: string): Perspective => ({
    key,
    icon,
    text,
    accessibilityLabel: `In that time you could have ${text}.`,
  });
  const words = minutes * WORDS_PER_MINUTE;
  const fittingBooks = booksBySize
    .filter(book => book.words <= words)
    .slice(0, 3);
  const book = fittingBooks[pick(fittingBooks.length)];
  const copies = book ? Math.floor(words / book.words) : 0;
  const result = [
    book
      ? line(
          'book',
          'layers',
          copies === 1
            ? `read all of ${book.title}`
            : `read ${integer(copies)} books the length of ${book.title}`,
        )
      : line(
          'pages',
          'layers',
          `read ${integer(Math.floor(words / WORDS_PER_PAGE))} pages`,
        ),
  ];
  // Favour longer units as the history window grows. A card draws once per category.
  const minimum = Math.min(12, minutes / 12);
  const choices = activityCatalogs
    .map(({ icon, families }) => ({
      icon,
      families: families.flatMap(({ id, topics, tasks }) => {
        const fitting = tasks.filter(
          task => task.minutes >= minimum && task.minutes <= minutes,
        );
        return fitting.length ? [{ id, topics, tasks: fitting }] : [];
      }),
    }))
    .filter(catalog => catalog.families.length)
    .map(({ icon, families }) => () => {
      const { id, topics, tasks } = families[pick(families.length)]!;
      const task = tasks[pick(tasks.length)]!;
      const units = Math.floor(minutes / task.minutes);
      const topic = topics[pick(topics.length)]!;
      const text = (units === 1 ? task.one : task.many)
        .replaceAll('{topic}', topic)
        .replaceAll('{count}', integer(units));
      return line(id, icon, text);
    });
  const fittingActivities = activities.filter(
    activity => activity.minutes <= minutes,
  );
  if (fittingActivities.length) {
    choices.push(() => {
      const activity = fittingActivities[pick(fittingActivities.length)]!;
      const ratio = minutes / activity.minutes;
      const units =
        activity.distance && ratio < 10
          ? Math.floor(ratio * 10) / 10
          : Math.floor(ratio);
      return line(
        activity.id,
        activity.distance ? 'sun' : 'spark',
        units === 1
          ? activity.one
          : activity.many.replace(
              '{count}',
              units < 10 ? String(units) : integer(units),
            ),
      );
    });
  }
  while (result.length < Math.floor(count) && choices.length) {
    const [choose] = choices.splice(pick(choices.length), 1);
    result.push(choose!());
  }
  return result;
}

export function distancePerspective(videos: number): Perspective | null {
  const metres = videos * (SWIPE_CM / 100);
  if (!Number.isFinite(metres) || metres < 6) return null;
  const landmark = landmarksBySize.find(item => metres >= 0.5 * item.metres);
  if (!landmark) return null;
  const { key, metres: size, phrase, length: long } = landmark;
  const ratio = metres / size;
  const dimension = long ? 'length' : 'height';
  const comparison =
    ratio >= 1.15
      ? `${quantity(ratio)} times the ${dimension} of ${phrase}`
      : ratio >= 0.85
        ? key === 'marathon'
          ? 'a whole marathon'
          : `as ${long ? 'long' : 'tall'} as ${phrase}`
        : `over half the ${dimension} of ${phrase}`;
  const travelled =
    metres >= 1000 ? `${quantity(metres / 1000)} km` : `${quantity(metres)} m`;
  const text = `${travelled} of thumb scrolling`;
  const detail = comparison.charAt(0).toUpperCase() + comparison.slice(1);
  return {
    key,
    icon: 'phone',
    text,
    detail,
    accessibilityLabel: `Estimated thumb travel was ${travelled}, ${comparison}.`,
  };
}
