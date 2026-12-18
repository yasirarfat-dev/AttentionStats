import type { IconName } from '../../ui/Icon';
import catalog from './perspectives.json';

export type Perspective = {
  key: string;
  icon: IconName;
  text: string;
  detail?: string;
  accessibilityLabel: string;
};

const { books, landmarks, comparisons, assumptions } = catalog;
export const WORDS_PER_MINUTE = assumptions.wordsPerMinute;
const WORDS_PER_PAGE = assumptions.wordsPerPage;
export const SWIPE_CM = assumptions.swipeCm;

export type Comparison = (typeof comparisons)[number] & {
  unitMinutes?: number;
  perMinute?: number;
  min?: number;
};
export const perspectiveComparisons = comparisons as Comparison[];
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

/** Whole numbers with separators; millions and billions in words so large counts stay readable. */
function largeNumber(n: number, digits: number): string {
  for (const [size, word] of [
    [1e9, 'billion'],
    [1e6, 'million'],
  ] as const)
    if (n >= size) {
      const scaled = n / size;
      return `${scaled < 10 ? Number(scaled.toPrecision(2)) : Math.round(scaled).toLocaleString('en-US')} ${word}`;
    }
  return Number(n.toPrecision(digits)).toLocaleString('en-US', {
    maximumFractionDigits: 1,
  });
}

/** Complete units, one decimal below ten, or a rounded "about" figure. */
export function amount(value: number, round: string): string {
  if (round === 'about') {
    if (value < 10) return String(Math.round(value * 10) / 10);
    if (value < 1000) return integer(Math.round(value));
    return largeNumber(value, 2);
  }
  if (round === 'tenth' && value < 10)
    return String(Math.floor(value * 10) / 10);
  const whole = Math.floor(value);
  return whole >= 1e6 ? largeNumber(whole, 3) : integer(whole);
}

function readingText(minutes: number, pick: (length: number) => number) {
  const words = minutes * WORDS_PER_MINUTE;
  const fitting = booksBySize.filter(book => book.words <= words).slice(0, 3);
  const book = fitting[pick(fitting.length)];
  if (!book) {
    const pages = Math.floor(words / WORDS_PER_PAGE);
    return pages === 1
      ? 'you could have read a page'
      : `you could have read ${integer(pages)} pages`;
  }
  const copies = Math.floor(words / book.words);
  return copies === 1
    ? `you could have read all of ${book.title}`
    : `you could have read ${amount(copies, 'whole')} books the length of ${book.title}`;
}

/**
 * Draws up to [count] lines from perspectives.json: what could have been done and what happened in the
 * world in the same time, alternating, each from a different category. Stable for the same seed.
 */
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
  const lines = perspectiveComparisons.flatMap(entry => {
    if (entry.id === 'pages')
      return [{ entry, text: readingText(minutes, pick) }];
    const unit =
      entry.unitMinutes ?? (entry.perMinute ? 1 / entry.perMinute : 0);
    if (!(unit > 0)) return [];
    const value = minutes / unit;
    const shown = amount(value, entry.round);
    if (value < (entry.min ?? 1) || shown === '0') return [];
    const text =
      shown === '1' ? entry.one : entry.many.replace('{count}', shown);
    return [{ entry, text }];
  });
  const pools: Record<'do' | 'world', typeof lines> = {
    do: lines.filter(line => line.entry.kind === 'do'),
    world: lines.filter(line => line.entry.kind !== 'do'),
  };
  const used = new Set<string>();
  const result: Perspective[] = [];
  const draw = (kind: 'do' | 'world') => {
    const pool = pools[kind].filter(line => !used.has(line.entry.category));
    if (!pool.length) return false;
    const { entry, text } = pool[pick(pool.length)]!;
    used.add(entry.category);
    result.push({
      key: entry.id,
      icon: entry.icon as IconName,
      text,
      accessibilityLabel: `In that time, ${text}.`,
    });
    return true;
  };
  const wanted = Math.floor(count);
  // The reading estimate always opens the card; then world facts and activities alternate.
  const reading = pools.do.find(line => line.entry.id === 'pages');
  if (reading) pools.do = [reading];
  const first = reading ? draw('do') : false;
  pools.do = lines.filter(line => line.entry.kind === 'do');
  for (
    let turn = first ? 1 : 0;
    result.length < wanted && turn < wanted * 2 + 1;
    turn++
  ) {
    const kind = turn % 2 === 0 ? 'do' : 'world';
    if (!draw(kind)) draw(kind === 'do' ? 'world' : 'do');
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
