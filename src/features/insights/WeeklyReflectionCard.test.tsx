import { useHistoryPage } from '../diary';
import { useMMKVNumber } from 'react-native-mmkv';
import { WeeklyReflectionCard } from './WeeklyReflectionCard';
import { shiftDate } from './dateRange';

jest.mock('../diary', () => ({
  useHistoryPage: jest.fn(),
  useAppIcons: () => ({}),
  sourceIcon: () => undefined,
}));
jest.mock('react-native', () => ({
  I18nManager: { isRTL: false },
  Pressable: 'Pressable',
  Text: 'Text',
  View: 'View',
  useWindowDimensions: () => ({ width: 360, fontScale: 1 }),
}));
jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useState: (initial: unknown) => [initial, jest.fn()],
}));
jest.mock('react-native-mmkv', () => ({ useMMKVNumber: jest.fn() }));
jest.mock('react-native-unistyles', () => ({
  StyleSheet: { create: () => ({}) },
}));
jest.mock('../../ui/Kit', () => ({
  Body: 'Body',
  Button: 'Button',
  Caption: 'Caption',
  Card: 'Card',
  Divider: 'Divider',
  Explanation: 'Explanation',
  Row: 'Row',
}));
jest.mock('../../ui/Charts', () => ({ AppIcon: 'AppIcon' }));
jest.mock('./WeeklyReminderSetting', () => ({
  WeeklyReminderSetting: 'WeeklyReminderSetting',
}));

function render({
  dates = 14,
  error = null,
  busy = false,
  loaded = true,
  expanded = true,
  savedDay,
}: {
  dates?: number;
  error?: string | null;
  busy?: boolean;
  loaded?: boolean;
  expanded?: boolean;
  savedDay?: number;
} = {}) {
  const refresh = jest.fn();
  const onBreaks = jest.fn();
  const onToggle = jest.fn();
  const saveDay = jest.fn();
  jest.mocked(useMMKVNumber).mockReturnValue([savedDay, saveDay]);
  (useHistoryPage as jest.Mock).mockReturnValue({
    history: loaded
      ? {
          zone: 'Asia/Dhaka',
          throughDay: '2026-11-23',
          snapshot: {
            days: Array.from({ length: dates }, (_, index) => ({
              day: shiftDate('2026-11-22', -index),
              apps: [],
              hours: Array(24).fill('0'),
              interventions: {},
            })),
          },
        }
      : null,
    error,
    busy,
    refresh,
  });
  const props: Record<string, any>[] = [];
  const texts: string[] = [];
  function visit(node: any) {
    if (Array.isArray(node)) node.forEach(visit);
    else if (typeof node === 'string') texts.push(node);
    else if (node?.props) {
      props.push(node.props);
      visit(
        typeof node.type === 'function'
          ? node.type(node.props)
          : node.props.children,
      );
    }
  }
  visit(WeeklyReflectionCard({ expanded, onToggle, onBreaks }));
  return { props, text: texts.join(' '), refresh, onBreaks, onToggle, saveDay };
}

test('the collapsed card exposes the disclosure without reading history', () => {
  jest.mocked(useHistoryPage).mockClear();
  const result = render({ expanded: false });
  expect(useHistoryPage).not.toHaveBeenCalled();
  const heading = result.props.find(item => item.title === 'Weekly Reflection');
  expect(heading?.expanded).toBe(false);
  heading!.onPress();
  expect(result.onToggle).toHaveBeenCalledTimes(1);
  expect(result.text).toBe('');
});

test('a full reflection links to review rather than applying a rule', () => {
  const result = render();
  expect(
    result.props.find(item => item.title === 'Weekly Reflection')?.expanded,
  ).toBe(true);
  expect(useHistoryPage).toHaveBeenLastCalledWith(true, '', '', '', 30, 30);
  expect(result.text).toContain('The same number of recorded encounters');
  expect(result.text).toContain('Weekly Video Totals');
  expect(result.text).toContain('Day by Day');
  const days = result.props.filter(
    item => item.accessibilityState?.selected !== undefined,
  );
  expect(days).toHaveLength(7);
  expect(days[0]?.accessibilityLabel).toContain(
    'Previous Week, 0 Video Encounters',
  );
  expect(result.text).toContain('collection gaps');
  expect(result.onBreaks).not.toHaveBeenCalled();
  result.props.find(item => item.label === 'Review mindful breaks')!.onPress();
  expect(result.onBreaks).toHaveBeenCalledTimes(1);
  expect(result.text).toContain('— Surface Time');
  const tiles = result.props.filter(item =>
    ['Video Encounters, 0', 'Surface Time, unavailable'].includes(
      item.accessibilityLabel,
    ),
  );
  expect(tiles).toHaveLength(2);
  expect(
    tiles.map(tile =>
      tile.children.map(
        (child: { props: { children?: string } }) => child.props.children,
      ),
    ),
  ).toEqual([
    ['0', undefined, 'Video Encounters'],
    ['—', undefined, 'Surface Time'],
  ]);
});

test('an incomplete install week hides comparison and suggestion controls', () => {
  const result = render({ dates: 3 });
  expect(result.text).toContain('A full completed week is not available yet');
  expect(result.text).not.toContain('Video Encounters');
  expect(result.text).not.toContain('Day by Day');
  expect(
    result.props.some(item => item.label === 'Review mindful breaks'),
  ).toBe(false);
});

test('a first complete week displays totals without inventing a previous week', () => {
  const result = render({ dates: 7 });
  expect(result.text).toContain(
    'The preceding week isn’t available for comparison',
  );
  expect(result.text).toContain('0 Video Encounters');
  expect(result.text).not.toContain('Previous Week');
});

test('the weekday arrows wrap and selecting Monday clears the persisted override', () => {
  const sunday = render({ savedDay: 0 });
  expect(sunday.text).toContain('Week starts: Sun');
  sunday.props
    .find(item => item.accessibilityLabel === 'Earlier start day')!
    .onPress();
  expect(sunday.saveDay).toHaveBeenLastCalledWith(6);
  sunday.props
    .find(item => item.accessibilityLabel === 'Later start day')!
    .onPress();
  expect(sunday.saveDay).toHaveBeenLastCalledWith(undefined);
  expect(render({ savedDay: 9 }).text).toContain('Week starts: Mon');
});

test('failed loads offer retry and suppress fabricated totals', () => {
  const result = render({ loaded: false, error: 'unavailable' });
  expect(result.text).toContain('Saved history is preserved');
  expect(result.text).not.toContain('Video Encounters');
  result.props
    .find(item => item.label === 'Retry weekly reflection')!
    .onPress();
  expect(result.refresh).toHaveBeenCalledTimes(1);
});

test('failed refresh labels retained history and disables retry while busy', () => {
  const result = render({ error: 'unavailable', busy: true });
  expect(result.text).toContain('Showing the last loaded observations');
  expect(
    result.props.find(item => item.label === 'Retry weekly reflection')!
      .disabled,
  ).toBe(true);
});
