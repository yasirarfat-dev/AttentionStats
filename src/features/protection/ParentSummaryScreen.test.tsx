import { useRef, useState } from 'react';
import { messages } from '../../localization/catalog';
import NativeDiary from '../../platform/specs/NativeDiary';
import { ParentSummaryScreen } from './ParentSummaryScreen';

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useCallback: (callback: unknown) => callback,
  useMemo: (create: () => unknown) => create(),
  useRef: jest.fn(),
  useState: jest.fn(),
}));
jest.mock('react-native', () => ({ AppState: { currentState: 'active' } }));
jest.mock('@react-navigation/native', () => ({ useFocusEffect: jest.fn() }));
jest.mock('../../localization/LanguageContext', () => ({
  useLanguage: () => ({ language: 'bn' }),
}));
jest.mock('../../platform/specs/NativeDiary', () => ({
  getParentSummary: jest.fn(),
}));
jest.mock('../../ui/Kit', () => ({
  Body: 'Body',
  Button: 'Button',
  Card: 'Card',
}));
jest.mock('../../ui/Screen', () => ({ Screen: 'Screen' }));

function collectProps(tree: any): Record<string, any>[] {
  if (Array.isArray(tree)) return tree.flatMap(collectProps);
  if (!tree?.props) return [];
  return [tree.props, ...collectProps(tree.props.children)];
}

test('a localized summary stays locked until approval and shows an exact count', async () => {
  const state: unknown[] = [];
  const refs: { current: unknown }[] = [];
  let stateIndex = 0;
  let refIndex = 0;
  (useState as jest.Mock).mockImplementation((initial: unknown) => {
    const index = stateIndex++;
    if (!(index in state)) state[index] = initial;
    return [state[index], (next: unknown) => (state[index] = next)];
  });
  (useRef as jest.Mock).mockImplementation((initial: unknown) => {
    const index = refIndex++;
    return (refs[index] ??= { current: initial });
  });
  const loadSummary = NativeDiary!.getParentSummary as jest.Mock;
  loadSummary.mockRejectedValueOnce({ code: 'AUTH_CANCELLED' });
  loadSummary.mockResolvedValueOnce(
    JSON.stringify({
      start: '2026-11-16',
      end: '2026-11-22',
      videos: '9007199254740993',
      sinceInstallation: true,
      noteEnabled: true,
      disconnectedAt: null,
      connected: false,
    }),
  );
  const copy = messages('bn');
  function render() {
    stateIndex = 0;
    refIndex = 0;
    return collectProps(ParentSummaryScreen({ onBack: jest.fn() }));
  }
  function approve() {
    return render()
      .find(control => control.label === copy.parentSummaryOpen)!
      .onPress();
  }

  expect(
    render().some(control => control.title === copy.parentSummaryWeek),
  ).toBe(false);
  expect(loadSummary).not.toHaveBeenCalled();

  await approve();
  let screen = render();
  expect(
    screen.some(
      control => control.children === copy.parentSummaryApprovalCancelled,
    ),
  ).toBe(true);
  expect(screen.some(control => control.title === copy.parentSummaryWeek)).toBe(
    false,
  );

  await approve();
  screen = render();
  expect(screen.some(control => control.title === copy.parentSummaryWeek)).toBe(
    true,
  );
  expect(
    screen.some(
      control =>
        control.children ===
        'ভিডিও দেখা যাওয়ার রেকর্ড ৯,০০,৭১,৯৯,২৫,৪৭,৪০,৯৯৩টি',
    ),
  ).toBe(true);
  expect(
    screen.some(
      control => control.children === copy.parentSummaryPartialCoverage,
    ),
  ).toBe(true);
  expect(
    screen.some(control => control.children === copy.parentSummaryNoNote),
  ).toBe(true);
});
