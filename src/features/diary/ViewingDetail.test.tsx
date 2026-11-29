import type { DiaryApp } from '../../platform/diaryStatus';
import { ViewingDetail } from './ViewingDetail';

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useMemo: (create: () => unknown) => create(),
}));
jest.mock('react-native', () => ({
  View: 'View',
  useWindowDimensions: () => ({ width: 360, fontScale: 1 }),
}));
jest.mock('react-native-unistyles', () => ({
  StyleSheet: { create: (styles: unknown) => styles },
}));
jest.mock('../../localization/LanguageContext', () => ({
  useLanguage: () => ({ language: 'bn' }),
}));
jest.mock('../../ui/Kit', () => ({
  Body: 'Body',
  Card: 'Card',
  Divider: 'Divider',
  Row: 'Row',
  SectionTitle: 'SectionTitle',
  Stat: 'Stat',
  StatDivider: 'StatDivider',
}));
jest.mock('../../ui/Charts', () => ({ AppIcon: 'AppIcon' }));

function inspect(node: any): Record<string, any>[] {
  if (Array.isArray(node)) return node.flatMap(inspect);
  if (!node?.props) return [];
  return [node.props, ...inspect(node.props.children)];
}

test('an empty history keeps unknown values and hides experimental playback', () => {
  const nodes = inspect(ViewingDetail({ days: [], loading: true }));
  expect(nodes.find(node => node.title)).toMatchObject({
    title: 'দেখার তথ্য',
    infoAccessibilityLabel: 'দেখার তথ্য সম্পর্কে',
  });
  expect(nodes.some(node => node.children === 'দেখার তথ্য লোড হচ্ছে…')).toBe(
    true,
  );
  expect(nodes.filter(node => node.label).map(node => node.value)).toEqual([
    '—',
    '—',
  ]);
});

test('saved playback retains localized zero, exact counts and duration with collection off', () => {
  const app: DiaryApp = {
    packageName: 'com.example.player',
    name: 'Synthetic player',
    social: 'instagram',
    appMs: null,
    appOpens: null,
    reelsMs: null,
    reelsCount: '1',
    videoCount: '1',
    adCount: '0',
    photoCount: '9007199254740993',
    revisitCount: '0',
    measuredVideoCount: '1',
    playbackMs: '9000',
    watchCount: '0',
    completionCount: null,
  };
  const nodes = inspect(
    ViewingDetail({
      days: [
        {
          day: '2026-11-23',
          apps: [app],
          hours: Array(24).fill('0'),
          interventions: {},
        },
      ],
      measurementEnabled: false,
    }),
  );
  expect(
    nodes.some(
      node => node.children === 'সংরক্ষিত প্লেব্যাক পরিমাপ · সংগ্রহ বন্ধ।',
    ),
  ).toBe(true);
  expect(nodes.filter(node => node.label).map(node => node.value)).toEqual([
    '৯,০০,৭১,৯৯,২৫,৪৭,৪০,৯৯৩',
    '০',
    '০',
    '—',
    '৯ সেকেন্ড',
    '১',
  ]);
});

test('enabled playback with no readable player statistics displays unknown counts and time', () => {
  const nodes = inspect(ViewingDetail({ days: [], measurementEnabled: true }));
  expect(nodes.filter(node => node.label).map(node => node.value)).toEqual([
    '—',
    '—',
    '—',
    '—',
    '—',
    '—',
  ]);
});

test('Today hides Viewing Details when playback is disabled and no measurement is saved', () => {
  expect(
    ViewingDetail({ days: [], playbackOnly: true, measurementEnabled: false }),
  ).toBeNull();
  const enabled = inspect(
    ViewingDetail({ days: [], playbackOnly: true, measurementEnabled: true }),
  );
  expect(enabled.filter(node => node.label).map(node => node.value)).toEqual([
    '—',
    '—',
    '—',
    '—',
  ]);
});
