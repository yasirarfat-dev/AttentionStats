import { act, useRef, useState } from 'react';
import NativeDiary from '../../platform/specs/NativeDiary';
import type { ProtectionSnapshot } from '../../platform/protectionStatus';
import { EntryPauseScreen } from './EntryPauseScreen';
import { useSchedules } from './useSchedules';

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useMemo: (create: () => unknown) => create(),
  useRef: jest.fn(),
  useState: jest.fn(),
}));
jest.mock('../../platform/specs/NativeDiary', () => ({
  configureEntryPauses: jest.fn(),
}));
jest.mock('./useSchedules', () => ({ useSchedules: jest.fn() }));
jest.mock('../../localization/LanguageContext', () => ({
  useLanguage: () => ({ language: 'bn' }),
}));
jest.mock('../../ui/Kit', () => ({
  Body: 'Body',
  Button: 'Button',
  Card: 'Card',
  CheckRow: 'CheckRow',
  Divider: 'Divider',
  Stepper: 'Stepper',
}));
jest.mock('../../ui/Screen', () => ({ Screen: 'Screen' }));
jest.mock('../../ui/Charts', () => ({ AppIcon: 'AppIcon' }));
jest.mock('../diary', () => ({ useAppIcons: () => ({}) }));
jest.mock('react-native-unistyles', () => ({
  StyleSheet: { create: (styles: unknown) => styles },
  useUnistyles: () => ({ theme: { faint: '#888' } }),
}));

function props(tree: any): Record<string, any>[] {
  if (Array.isArray(tree)) return tree.flatMap(props);
  if (!tree?.props) return [];
  return [tree.props, ...props(tree.props.children)];
}

test('localized pause durations are presented separately from the revision-checked save', async () => {
  const states: unknown[] = [];
  let cursor = 0;
  const savingRef = { current: false };
  (useRef as jest.Mock).mockReturnValue(savingRef);
  (useState as jest.Mock).mockImplementation((initial: unknown) => {
    const index = cursor++;
    if (!(index in states)) states[index] = initial;
    return [
      states[index],
      (next: unknown) => {
        states[index] = next;
      },
    ];
  });
  const packageName = 'com.example.player';
  const app = 'Synthetic player';
  const snapshot: ProtectionSnapshot = {
    revision: '12',
    accessibility: true,
    entryPauses: [],
    groups: [],
    windows: [],
  };
  (useSchedules as jest.Mock).mockReturnValue({
    snapshot,
    apps: [{ packageName, name: app, shortVideos: true }],
    busy: false,
    refresh: jest.fn(),
  });
  const save = NativeDiary!.configureEntryPauses as jest.Mock;
  save.mockResolvedValue(
    JSON.stringify({
      ...snapshot,
      revision: '14',
      entryPauses: [{ packageName, seconds: 6 }],
    }),
  );
  function render() {
    cursor = 0;
    const controls = props(EntryPauseScreen({ onBack: jest.fn() }));
    return {
      controls,
      named(label: string) {
        const control = controls.find(
          item => item.label === label || item.title === label,
        );
        if (!control) throw new Error(`Missing control ${label}`);
        return control;
      },
    };
  }

  expect(render().named('বিরতি পর্যালোচনা করুন').disabled).toBe(true);
  render().named(app).onChange(true);
  const stepper = render().named(`${app} খোলার বিরতি`);
  expect(stepper.displayValue).toBe('৫');
  expect(stepper.accessibilityLabels.value).toBe(`${app} · ৫ সেকেন্ড`);
  stepper.onChange(6);
  snapshot.revision = '13';
  render().named('বিরতি পর্যালোচনা করুন').onPress();
  expect(
    render().controls.some(item => item.children === `${app} · ৬ সেকেন্ড`),
  ).toBe(true);
  expect(save).not.toHaveBeenCalled();
  await act(async () => render().named('বিরতি সংরক্ষণ করুন').onPress());
  expect(save).toHaveBeenCalledWith(
    JSON.stringify([{ packageName, seconds: 6 }]),
    '12',
  );
  expect(render().named('বিরতি পর্যালোচনা করুন').disabled).toBe(true);
});
