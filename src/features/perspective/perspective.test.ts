import { activityCatalogs } from './catalogs';
import { activities } from './catalogs/references.json';
import { achievements, distancePerspective, quantity } from './perspective';

const perspectives = (minutes: number, seed = 0, count = 4) =>
  achievements(minutes * 60_000, count, seed);

test('the editable catalogs contain at least 2,000 distinct, complete comparisons', () => {
  const families = activityCatalogs.flatMap(catalog => catalog.families);
  expect(new Set(families.map(family => family.id)).size).toBe(families.length);

  const lines = new Set<string>();
  for (const { topics, tasks } of families) {
    expect(topics.length).toBeGreaterThan(0);
    expect(tasks.length).toBeGreaterThan(0);
    for (const task of tasks) {
      expect(task.minutes).toBeGreaterThan(0);
      expect(Number.isInteger(task.minutes)).toBe(true);
      expect(task.one.match(/\{\w+\}/g)).toEqual(['{topic}']);
      expect(task.many.match(/\{\w+\}/g)?.sort()).toEqual([
        '{count}',
        '{topic}',
      ]);
      for (const topic of topics) {
        expect(topic.trim()).not.toBe('');
        const rendered = task.one.replace('{topic}', topic);
        expect(lines.has(rendered)).toBe(false);
        lines.add(rendered);
      }
    }
  }
  expect(lines.size).toBeGreaterThanOrEqual(2_000);
});

test('a reading comparison fits the time, and qualifying book titles can vary', () => {
  expect(perspectives(5, 0, 1)[0]?.text).toBe('read 4 pages');
  expect(perspectives(67.999, 0, 1)[0]?.key).toBe('pages');
  expect(perspectives(68, 0, 1)[0]?.text).toBe('read all of The Little Prince');
  expect(
    new Set(
      Array.from(
        { length: 20 },
        (_, seed) => perspectives(480, seed, 1)[0]?.text,
      ),
    ).size,
  ).toBeGreaterThan(1);
});

test('nearby day seeds give variety while each day stays stable', () => {
  const displayed = new Set<string>();
  for (let seed = 20_000; seed < 20_100; seed++) {
    const result = perspectives(20, seed);
    expect(result).toHaveLength(4);
    expect(result).toEqual(perspectives(20, seed));
    expect(result.slice(0, 2)).toEqual(perspectives(20, seed, 2));
    expect(new Set(result.map(item => item.key)).size).toBe(4);
    for (const item of result) {
      expect(item.accessibilityLabel).toBe(
        `In that time you could have ${item.text}.`,
      );
      expect(item.text).not.toMatch(/[{}]|wasted|addicted|guilt/i);
    }
    for (const item of result.slice(1)) displayed.add(item.text);
  }
  expect(displayed.size).toBeGreaterThan(210);
});

test('short sessions and long ranges both use eligible, whole activity units', () => {
  const short = perspectives(5, 17, 20);
  const long = perspectives(480, 17, 20);
  expect(short).toHaveLength(8);
  expect(long).toHaveLength(8);
  expect(short.find(item => item.key === 'cycle')?.text).toBe('cycled 1.3 km');

  for (const [minutes, options] of [
    [5, short],
    [480, long],
  ] as const) {
    for (const option of options.slice(1)) {
      const family = activityCatalogs
        .flatMap(catalog => catalog.families)
        .find(item => item.id === option.key);
      if (!family) {
        expect(
          activities.some(
            activity =>
              activity.id === option.key && activity.minutes <= minutes,
          ),
        ).toBe(true);
        continue;
      }
      expect(
        family.tasks.some(task => {
          const count = Math.floor(minutes / task.minutes);
          if (count === 0) return false;
          return family.topics.some(
            topic =>
              option.text ===
              (count === 1 ? task.one : task.many)
                .replace('{topic}', topic)
                .replace('{count}', count.toLocaleString('en-US')),
          );
        }),
      ).toBe(true);
    }
  }
});

test('empty and invalid intervals produce no time comparison', () => {
  for (const ms of [-1, 0, 299999, NaN, Infinity]) {
    expect(achievements(ms, 4, 0)).toEqual([]);
  }
  for (const count of [0, -1, NaN, Infinity]) {
    expect(achievements(300000, count, 0)).toEqual([]);
  }
});

// Legacy distance formatting remains unchanged.
test.each([
  [0.25, 'a quarter of'],
  [0.4, 'half'],
  [0.6, 'three quarters of'],
  [0.85, '1'],
  [1.15, '1.2'],
  [10.5, '11'],
])('distance quantity %s', (q, expected) => {
  expect(quantity(q as number)).toBe(expected);
});

const distance = (metres: number) => distancePerspective(metres / 0.11);

test('distance threshold and the three phrasing bands', () => {
  expect(distancePerspective(54)).toBeNull();
  expect(distancePerspective(-1)).toBeNull();
  expect(distancePerspective(Infinity)).toBeNull();
  expect(distance(6)).toMatchObject({
    text: '6 m of thumb scrolling',
    detail: 'Over half the length of a city bus',
  });
  expect(distance(10.2)?.detail).toBe('As long as a city bus');
  expect(distance(13.8)?.detail).toContain('times the length of a city bus');
  expect(distancePerspective(380)).toMatchObject({
    text: '42 m of thumb scrolling',
    detail: '1.4 times the length of a blue whale',
  });
});

test.each([
  [6, 'bus'],
  [15, 'whale'],
  [46.5, 'liberty'],
  [52.5, 'pitch'],
  [165, 'eiffel'],
  [221.5, 'empire'],
  [414, 'burj'],
  [4424.5, 'everest'],
  [21097.5, 'marathon'],
])('selects the largest eligible landmark at %s metres', (metres, key) => {
  expect(distance(metres)?.key).toBe(key);
});

test('marathon and Everest use their special dimension wording', () => {
  expect(distance(22000)?.detail).toBe('Over half the length of a marathon');
  expect(distance(42195)?.detail).toBe('A whole marathon');
  expect(distance(84390)?.detail).toBe('2 times the length of a marathon');
  expect(distance(8849)?.detail).toBe('As tall as Mount Everest');
  expect(distance(17698)?.detail).toBe('2 times the height of Mount Everest');
});

test('long distances read in kilometres and lengths use long wording', () => {
  expect(distance(8849)).toMatchObject({
    text: '8.8 km of thumb scrolling',
    detail: 'As tall as Mount Everest',
  });
  expect(distance(26)).toMatchObject({
    text: '26 m of thumb scrolling',
    detail: 'As long as a blue whale',
  });
});
