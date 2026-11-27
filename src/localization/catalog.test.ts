import { interpolate, languages, messages, readLanguage } from './catalog';
import { catalogs } from './generated/catalogs';
import { localeFormats } from './localeFormats';

test('an unsupported or malformed language falls back to English', () => {
  expect(readLanguage('')).toBe('en');
  expect(readLanguage('toString')).toBe('en');
  expect(readLanguage('../en')).toBe('en');
  for (const language of languages)
    expect(readLanguage(language)).toBe(language);
});

test('only English is selectable and old language preferences resolve to English', () => {
  expect(languages).toEqual(['en']);
  expect(readLanguage('bn')).toBe('en');
  expect(readLanguage('ja')).toBe('en');
});

test('locale formatting uses the added language conventions', () => {
  const count = '12345678901234567890';
  expect(localeFormats('fr').count(count)).toBe(
    '12\u202f345\u202f678\u202f901\u202f234\u202f567\u202f890',
  );
  expect(localeFormats('de').count(count)).toBe('12.345.678.901.234.567.890');
  expect(localeFormats('ja').duration(630_000)).toBe('10分');
  expect(localeFormats('ko').duration(630_000)).toBe('10분');
  expect(localeFormats('zh').duration(630_000)).toBe('10分钟');
});

test('every translation preserves the placeholders from the English message', () => {
  const english = messages('en');
  for (const { messages: translated } of Object.values(catalogs)) {
    for (const key of Object.keys(english) as (keyof typeof english)[]) {
      expect(translated[key].trim()).not.toBe('');
      expect(translated[key].match(/\{\w+\}/g)?.sort()).toEqual(
        english[key].match(/\{\w+\}/g)?.sort(),
      );
    }
  }
  expect(interpolate('Using {zone}', { zone: 'Asia/Dhaka' })).toBe(
    'Using Asia/Dhaka',
  );
});

test('locale formatting keeps large encounter totals exact and dates civil', () => {
  const count = '12345678901234567890';
  expect(localeFormats('en').count(count)).toBe('12,345,678,901,234,567,890');
  expect(localeFormats('es').count(count)).toBe('12.345.678.901.234.567.890');
  expect(localeFormats('bn').count(count)).toBe(
    '১,২৩,৪৫,৬৭,৮৯,০১,২৩,৪৫,৬৭,৮৯০',
  );
  const spanish = localeFormats('es');
  expect(spanish.range('2026-11-16', '2026-11-22')).toMatch(/16.*nov.*22.*nov/);
  expect(spanish.duration(null)).toBe('—');
  expect(spanish.duration(630_000)).toBe('10 min');
});

test('focus countdown keeps total minutes and localizes the zero-padded seconds', () => {
  expect(localeFormats('en').countdown(125)).toBe('2:05');
  expect(localeFormats('bn').countdown(125)).toBe('২:০৫');
  expect(localeFormats('bn').countdown(10800)).toBe('১৮০:০০');
  const spoken = interpolate(messages('bn').focusClockSpoken, {
    duration: localeFormats('bn').duration(180_000),
  });
  expect(spoken).toContain('৩ মিনিট');
});
