import { useHistoryPage } from '../diary';
import { WeeklyReflectionCard } from './WeeklyReflectionCard';
import { shiftDate } from './dateRange';

jest.mock('../diary', () => ({
  useHistoryPage: jest.fn(),
  useAppIcons: () => ({}),
  sourceIcon: () => undefined,
}));
jest.mock('react-native', () => ({
  Text: 'Text',
  View: 'View',
  useWindowDimensions: () => ({ width: 360, fontScale: 1 }),
}));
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
}: {
  dates?: number;
  error?: string | null;
  busy?: boolean;
  loaded?: boolean;
  expanded?: boolean;
} = {}) {
  const refresh = jest.fn();
  const onBreaks = jest.fn();
  const onToggle = jest.fn();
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
  return { props, text: texts.join(' '), refresh, onBreaks, onToggle };
}

test('the collapsed card exposes the disclosure without reading history', () => {
  jest.mocked(useHistoryPage).mockClear();
  const result = render({ expanded: false });
  expect(useHistoryPage).not.toHaveBeenCalled();
  const heading = result.props.find(item => item.title === 'Weekly reflection');
  expect(heading?.expanded).toBe(false);
  heading!.onPress();
  expect(result.onToggle).toHaveBeenCalledTimes(1);
  expect(result.text).toBe('');
});

test('a full reflection links to review rather than applying a rule', () => {
  const result = render();
  expect(
    result.props.find(item => item.title === 'Weekly reflection')?.expanded,
  ).toBe(true);
  expect(useHistoryPage).toHaveBeenLastCalledWith(true, '', '', '', 30, 30);
  expect(result.text).toContain('The same number of recorded encounters');
  expect(result.text).toContain('collection gaps');
  expect(result.onBreaks).not.toHaveBeenCalled();
  result.props.find(item => item.label === 'Review mindful breaks')!.onPress();
  expect(result.onBreaks).toHaveBeenCalledTimes(1);
  expect(result.text).toContain('Recorded video surface time —');
});

test('an incomplete install week hides comparison and suggestion controls', () => {
  const result = render({ dates: 3 });
  expect(result.text).toContain('A full completed week is not available yet');
  expect(result.text).not.toContain('Recorded video encounters');
  expect(
    result.props.some(item => item.label === 'Review mindful breaks'),
  ).toBe(false);
});

test('a first complete week displays totals without inventing a previous week', () => {
  const result = render({ dates: 7 });
  expect(result.text).toContain('A second full week is needed');
  expect(result.text).toContain('Recorded video encounters 0');
  expect(result.text).not.toContain('Previous recorded encounters');
});

test('failed loads offer retry and suppress fabricated totals', () => {
  const result = render({ loaded: false, error: 'unavailable' });
  expect(result.text).toContain('Saved history is preserved');
  expect(result.text).not.toContain('Recorded video encounters');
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
