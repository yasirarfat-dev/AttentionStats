import { durationUnits, languageTag, type AppLanguage } from './catalog';

export function localeFormats(language: AppLanguage) {
  const locale = languageTag(language);
  const units = durationUnits(language);
  const number = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 1,
  });
  const digits = new Map(
    Array.from({ length: 10 }, (_, digit) => [
      String(digit),
      number.format(digit),
    ]),
  );
  const grouping = number.formatToParts(1234567890123);
  const sizes = grouping
    .filter(part => part.type === 'integer')
    .map(part => Array.from(part.value).length);
  const lastGroup = sizes.at(-1) ?? 3;
  const middleGroup = sizes.at(-2) ?? lastGroup;
  const separator = grouping.find(part => part.type === 'group')?.value ?? ',';
  const date = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  const clock = new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  });
  const civilDate = (day: string) => date.format(new Date(day + 'T12:00:00Z'));
  return {
    count(value: string) {
      // All encounter totals are non-negative decimal strings. Keep full precision.
      if (value.length <= 15) return number.format(Number(value));
      let end = value.length;
      let size = lastGroup;
      const groups: string[] = [];
      while (end > 0) {
        const start = Math.max(0, end - size);
        groups.unshift(
          value
            .slice(start, end)
            .replace(/[0-9]/g, digit => digits.get(digit) ?? digit),
        );
        end = start;
        size = middleGroup;
      }
      return groups.join(separator);
    },
    date: civilDate,
    percent: (value: number) => percent.format(value),
    range: (start: string, end: string) =>
      [start, end].map(civilDate).join(' – '),
    hour(hour: number) {
      return clock.format(new Date(Date.UTC(2000, 0, 1, hour)));
    },
    countdown(seconds: number) {
      const minutes = Math.floor(seconds / 60);
      const remainder = String(seconds % 60).padStart(2, '0');
      return `${minutes}:${remainder}`.replace(
        /[0-9]/g,
        digit => digits.get(digit) ?? digit,
      );
    },
    duration(ms: number | null) {
      if (ms === null || !Number.isFinite(ms) || ms < 0) return '—';
      const unit = (value: number, index: number) =>
        number.format(value) + units[index];
      if (ms < 60_000) return unit(Math.floor(ms / 1000), 0);
      const minutes = Math.floor(ms / 60_000);
      if (minutes < 60) return unit(minutes, 1);
      const hours = Math.floor(minutes / 60);
      if (hours < 48) return unit(hours, 2) + ' ' + unit(minutes % 60, 1);
      return unit(Math.floor(hours / 24), 3) + ' ' + unit(hours % 24, 2);
    },
  };
}
