import {
  achievements,
  amount,
  distancePerspective,
  perspectiveComparisons,
  quantity,
} from './perspective';

const perspectives = (minutes: number, seed = 0, count = 4) =>
  achievements(minutes * 60_000, count, seed);

test('every comparison in perspectives.json is complete, sourced and distinct', () => {
  const ids = new Set<string>();
  for (const entry of perspectiveComparisons) {
    expect(ids.has(entry.id)).toBe(false);
    ids.add(entry.id);
    expect(['do', 'world']).toContain(entry.kind);
    expect(['whole', 'tenth', 'about']).toContain(entry.round);
    expect(entry.source.length).toBeGreaterThan(5);
    expect(entry.one).not.toMatch(/[{}]/);
    expect(entry.many.match(/\{\w+\}/g)).toEqual(['{count}']);
    for (const text of [entry.one, entry.many]) {
      expect(text).toBe(text.trim());
      expect(text).not.toMatch(/[.!]$/);
      expect(text).not.toMatch(/wasted|addicted|guilt|should have/i);
      if (entry.kind === 'do') expect(text).toMatch(/^you could have /);
    }
    if (entry.round === 'about') expect(entry.many).toMatch(/about/);
    if (entry.id !== 'pages')
      expect((entry.unitMinutes ?? 0) > 0 || (entry.perMinute ?? 0) > 0).toBe(
        true,
      );
  }
  expect(perspectiveComparisons.length).toBeGreaterThanOrEqual(40);
});

test('figures are rounded honestly', () => {
  expect(amount(2.79, 'tenth')).toBe('2.7');
  expect(amount(2.79, 'whole')).toBe('2');
  expect(amount(2800, 'about')).toBe('2,800');
  expect(amount(5760, 'about')).toBe('5,800');
  expect(amount(24_710_400, 'about')).toBe('25 million');
  expect(amount(5.76, 'about')).toBe('5.8');
  expect(amount(1_234_567, 'whole')).toBe('1.2 million');
});

test('reading picks a book that fits, or whole pages', () => {
  const reading = (minutes: number, seed = 0) =>
    perspectives(minutes, seed, 20).find(item => item.key === 'pages')?.text;
  expect(reading(5)).toBe('you could have read 4 pages');
  expect(reading(67.999)).toMatch(/pages$/);
  expect(reading(68)).toBe('you could have read all of The Little Prince');
  expect(
    new Set(Array.from({ length: 20 }, (_, seed) => reading(480, seed))).size,
  ).toBeGreaterThan(1);
});

test('a card alternates what you could have done with world facts, one per category', () => {
  const displayed = new Set<string>();
  for (let seed = 20_000; seed < 20_100; seed++) {
    const result = perspectives(40, seed);
    expect(result).toHaveLength(4);
    expect(result).toEqual(perspectives(40, seed));
    expect(result.map(item => item.text.startsWith('you could have'))).toEqual([
      true,
      false,
      true,
      false,
    ]);
    const categories = result.map(
      item =>
        perspectiveComparisons.find(entry => entry.id === item.key)!.category,
    );
    expect(new Set(categories).size).toBe(4);
    for (const item of result) {
      expect(item.accessibilityLabel).toBe(`In that time, ${item.text}.`);
      expect(item.text).not.toMatch(/[{}]|NaN|undefined/);
      displayed.add(item.text);
    }
  }
  expect(displayed.size).toBeGreaterThan(30);
});

test('lines appear only once their unit fits, from short sessions to long ranges', () => {
  expect(perspectives(5, 1, 40).map(item => item.key)).not.toContain('meal');
  const short = perspectives(5, 3, 40);
  expect(short.length).toBeGreaterThan(5);
  const long = perspectives(9_360, 3, 40);
  for (const item of long) expect(item.text).not.toMatch(/ 0 /);
  const line = (minutes: number, key: string) => {
    for (let seed = 0; seed < 500; seed++) {
      const found = perspectives(minutes, seed, 40).find(i => i.key === key);
      if (found) return found.text;
    }
    return undefined;
  };
  expect(line(40, 'heartbeat')).toBe('your heart beat about 2,800 times');
  expect(line(8.32 * 3, 'sunlight')).toBe(
    'sunlight could have crossed the 150 million km from the Sun to Earth 3 times',
  );
  expect(line(40, 'walk')).toBe('you could have walked 3.3 km');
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

test('the reading estimate always opens the card', () => {
  for (const minutes of [6, 40, 600, 6_300])
    for (const seed of [1, 2, 3, 4, 5]) {
      const lines = achievements(minutes * 60_000, 4, seed);
      expect(lines[0]?.key).toBe('pages');
      expect(lines).toHaveLength(4);
    }
});
