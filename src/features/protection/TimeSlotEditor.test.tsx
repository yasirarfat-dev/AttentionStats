import { useState } from 'react';
import type {
  AppGroup,
  ProtectableApp,
  TimeSlot,
} from '../../platform/protectionStatus';
import { TimeSlotEditor } from './TimeSlotEditor';

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useState: jest.fn(),
}));
jest.mock('react-native-unistyles', () => ({
  useUnistyles: () => ({ theme: {} }),
  StyleSheet: { create: () => ({}) },
}));
jest.mock('../../ui/Kit', () => ({
  Body: 'Body',
  Button: 'Button',
  Card: 'Card',
  SectionTitle: 'SectionTitle',
  Segmented: 'Segmented',
  Title: 'Title',
}));
jest.mock('./AppSelection', () => ({ AppSelection: 'AppSelection' }));
jest.mock('../../ui/Screen', () => ({ Screen: 'Screen' }));

const social: AppGroup = {
  id: 'social',
  name: 'Social',
  packages: ['com.example.social'],
};
const other: AppGroup = {
  id: 'other',
  name: 'Other',
  packages: ['com.example.other'],
};
const apps: ProtectableApp[] = [
  { packageName: social.packages[0]!, name: 'Social', shortVideos: true },
  { packageName: other.packages[0]!, name: 'Other', shortVideos: false },
];

// Exercise editor choices without a native renderer. State persists between
// renders, including the same draft receiving a refreshed installed-app list.
function editor(initial?: TimeSlot, initialGroup: string = social.id) {
  const states: unknown[] = [];
  let cursor = 0;
  (useState as jest.Mock).mockImplementation((value: unknown) => {
    const index = cursor++;
    if (!(index in states))
      states[index] = typeof value === 'function' ? value() : value;
    return [states[index], (next: unknown) => (states[index] = next)];
  });
  const onSave = jest.fn();
  const onBack = jest.fn();
  function render(installed = apps, busy = false) {
    cursor = 0;
    const tree = TimeSlotEditor({
      groups: [social, other],
      apps: installed,
      initial,
      initialGroup,
      busy,
      error: null,
      onSave,
      onBack,
    });
    const props: Record<string, any>[] = [];
    function visit(node: any) {
      if (Array.isArray(node)) node.forEach(visit);
      else if (node?.props) {
        props.push(node.props);
        visit(node.props.children);
      }
    }
    visit(tree);
    const control = (label: string) => {
      const found = props.find(item => item.label === label);
      if (!found) throw new Error(`Missing editor control: ${label}`);
      return found;
    };
    return { props, control };
  }
  return { render, onSave, onBack };
}

test.each([
  ['Bedtime', 127, 1320, 420],
  ['Study', 31, 960, 1080],
  ['Work', 31, 540, 1020],
])(
  '%s fills timing without saving or changing the selected short-video rule',
  (name, days, startMinute, endMinute) => {
    const draft = editor();
    draft.render().control('Blocking scope').onChange('short_videos');
    draft.render().control('Slot timing').onChange('always');
    draft
      .render()
      .control(name as string)
      .onPress();
    expect(draft.onSave).not.toHaveBeenCalled();
    const review = draft.render();
    expect(review.control('Slot timing').value).toBe('custom');
    review.control('Save time slot (off)').onPress();
    expect(draft.onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        groupId: social.id,
        scope: 'short_videos',
        allowOnly: false,
        allDay: false,
        days,
        startMinute,
        endMinute,
        enabled: false,
      }),
      undefined,
    );
  },
);

test('presets preserve Allow only and remain editable before saving', () => {
  const draft = editor(undefined, other.id);
  draft.render().control('Time slot app rule').onChange('allow');
  draft.render().control('Bedtime').onPress();
  draft
    .render()
    .props.find(item => item.accessibilityLabel === 'Sun')!
    .onPress();
  draft.render().control('Save time slot (off)').onPress();
  expect(draft.onSave).toHaveBeenCalledWith(
    expect.objectContaining({
      groupId: other.id,
      allowOnly: true,
      scope: 'app',
      days: 63,
      enabled: false,
    }),
    undefined,
  );
});

test('preset timing does not select apps or save when the draft is abandoned', () => {
  const draft = editor(undefined, 'missing');
  draft.render().control('Work').onPress();
  expect(draft.render().control('Save time slot (off)').disabled).toBe(true);
  draft
    .render()
    .props.find(item => item.back)!
    .back.onPress();
  expect(draft.onSave).not.toHaveBeenCalled();
  expect(draft.onBack).toHaveBeenCalledTimes(1);
});

test('presets are disabled while saving and absent when editing an existing slot', () => {
  const draft = editor();
  expect(draft.render(apps, true).control('Bedtime').disabled).toBe(true);
  const existing = editor({
    id: 'existing',
    groupId: social.id,
    scope: 'app',
    allDay: false,
    days: 1,
    startMinute: 300,
    endMinute: 660,
    enabled: true,
  });
  expect(
    existing.render().props.some(item => item.title === 'Start with a preset'),
  ).toBe(false);
});

test('All days clears/selects the draft, follows individual days and saves the selected mask off', () => {
  const draft = editor();
  const day = (label: string) =>
    draft.render().props.find(item => item.accessibilityLabel === label)!;
  expect(day('All days').accessibilityState.checked).toBe(true);
  day('All days').onPress();
  expect(draft.render().control('Save time slot (off)').disabled).toBe(true);
  day('Mon').onPress();
  expect(day('All days').accessibilityState.checked).toBe(false);
  draft.render().control('Save time slot (off)').onPress();
  expect(draft.onSave).toHaveBeenLastCalledWith(
    expect.objectContaining({ days: 1, enabled: false }),
    undefined,
  );
  day('All days').onPress();
  expect(day('All days').accessibilityState.checked).toBe(true);
  day('Sun').onPress();
  expect(day('All days').accessibilityState.checked).toBe(false);
  day('Sun').onPress();
  expect(day('All days').accessibilityState.checked).toBe(true);
  draft.render().control('Save time slot (off)').onPress();
  expect(draft.onSave).toHaveBeenLastCalledWith(
    expect.objectContaining({ days: 127, enabled: false }),
    undefined,
  );
});

test('catalog loss preserves a short-video draft and prevents whole-app fallback', () => {
  const draft = editor();
  draft.render().control('Blocking scope').onChange('short_videos');
  const refreshed = draft.render([]);
  expect(refreshed.control('Blocking scope').value).toBe('short_videos');
  expect(refreshed.control('Save time slot (off)').disabled).toBe(true);
  expect(draft.onSave).not.toHaveBeenCalled();
});

test('changing to an unsupported group requires an explicit whole-app choice', () => {
  const draft = editor();
  draft.render().control('Blocking scope').onChange('short_videos');
  draft
    .render()
    .props.find(item => Array.isArray(item.selected))!
    .onChange(other.packages);
  const unsupported = draft.render();
  expect(unsupported.control('Blocking scope').value).toBe('short_videos');
  expect(unsupported.control('Save time slot (off)').disabled).toBe(true);
  unsupported.control('Blocking scope').onChange('app');
  const explicit = draft.render();
  expect(explicit.control('Save time slot (off)').disabled).toBe(false);
  explicit.control('Save time slot (off)').onPress();
  expect(draft.onSave).toHaveBeenCalledWith(
    expect.objectContaining({
      groupId: other.id,
      scope: 'app',
      enabled: false,
    }),
    undefined,
  );
});

test('returning to a supported group retains the chosen short-video scope', () => {
  const draft = editor();
  draft.render().control('Blocking scope').onChange('short_videos');
  draft
    .render()
    .props.find(item => Array.isArray(item.selected))!
    .onChange(other.packages);
  expect(draft.render().control('Save time slot (off)').disabled).toBe(true);
  draft
    .render()
    .props.find(item => Array.isArray(item.selected))!
    .onChange(social.packages);
  const supported = draft.render();
  expect(supported.control('Blocking scope').value).toBe('short_videos');
  expect(supported.control('Save time slot (off)').disabled).toBe(false);
  supported.control('Save time slot (off)').onPress();
  expect(draft.onSave).toHaveBeenCalledWith(
    expect.objectContaining({
      groupId: social.id,
      scope: 'short_videos',
      enabled: false,
    }),
    undefined,
  );
});

test('a per-app shortcut saves the requested group instead of the first group', () => {
  const draft = editor(undefined, other.id);
  const shortcut = draft.render();
  expect(shortcut.control('Blocking scope').options).toEqual([
    { value: 'app', label: 'Whole app' },
  ]);
  expect(shortcut.control('Save time slot (off)').disabled).toBe(false);
  shortcut.control('Save time slot (off)').onPress();
  expect(draft.onSave).toHaveBeenCalledWith(
    expect.objectContaining({
      groupId: other.id,
      scope: 'app',
      enabled: false,
    }),
    undefined,
  );
});

test('an existing selective slot stays selective when its app is unavailable', () => {
  const draft = editor({
    id: 'slot',
    groupId: social.id,
    scope: 'short_videos',
    allDay: false,
    days: 127,
    startMinute: 300,
    endMinute: 660,
    enabled: true,
  });
  const refreshed = draft.render([]);
  expect(refreshed.control('Save time slot (off)').disabled).toBe(false);
  refreshed.control('Save time slot (off)').onPress();
  expect(draft.onSave).toHaveBeenCalledWith(
    expect.objectContaining({
      id: 'slot',
      scope: 'short_videos',
      enabled: false,
    }),
    undefined,
  );
});

test('leaving an edited draft does not save a schedule', () => {
  const draft = editor();
  draft.render().control('Blocking scope').onChange('short_videos');
  draft
    .render()
    .props.find(item => item.back?.label === 'Back to schedules')!
    .back.onPress();
  expect(draft.onBack).toHaveBeenCalledTimes(1);
  expect(draft.onSave).not.toHaveBeenCalled();
});

test('equal custom times cannot save, while an explicit all-day choice uses canonical times', () => {
  const draft = editor({
    id: 'slot',
    groupId: social.id,
    scope: 'app',
    allDay: false,
    days: 1,
    startMinute: 300,
    endMinute: 300,
    enabled: false,
  });
  expect(draft.render().control('Save time slot (off)').disabled).toBe(true);
  draft.render().control('Slot timing').onChange('always');
  const allDay = draft.render();
  expect(allDay.control('Save time slot (off)').disabled).toBe(false);
  allDay.control('Save time slot (off)').onPress();
  expect(draft.onSave).toHaveBeenCalledWith(
    expect.objectContaining({
      days: 1,
      startMinute: 0,
      endMinute: 0,
      allDay: true,
      enabled: false,
    }),
    undefined,
  );
});

test('editing an overnight slot preserves start-day boundaries and requires reactivation', () => {
  const draft = editor({
    id: 'overnight',
    groupId: social.id,
    scope: 'app',
    allDay: false,
    days: 64,
    startMinute: 1380,
    endMinute: 60,
    enabled: true,
  });
  const edited = draft.render();
  expect(edited.control('Save time slot (off)').disabled).toBe(false);
  edited.control('Save time slot (off)').onPress();
  expect(draft.onSave).toHaveBeenCalledWith(
    expect.objectContaining({
      id: 'overnight',
      days: 64,
      startMinute: 1380,
      endMinute: 60,
      enabled: false,
    }),
    undefined,
  );
});
