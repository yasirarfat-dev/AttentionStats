import { useState } from 'react';
import { useDiary } from '../diary';
import { ProtectionToolScreen } from './ProtectionToolScreen';

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useState: jest.fn(),
  useEffect: jest.fn(),
  useRef: (current: unknown) => ({ current }),
  useCallback: (callback: unknown) => callback,
}));
jest.mock('@react-navigation/native', () => ({ useFocusEffect: jest.fn() }));
jest.mock('../diary', () => ({
  useDiary: jest.fn(),
  useAppIcons: () => ({}),
}));
jest.mock('../sources', () => ({ useReels: () => ({}) }));
jest.mock('../../ui/Charts', () => ({ AppIcon: 'AppIcon' }));
jest.mock('../../ui/Kit', () => ({
  Body: 'Body',
  Button: 'Button',
  Card: 'Card',
  Stepper: 'Stepper',
  ToggleRow: 'ToggleRow',
}));
jest.mock('../../ui/Screen', () => ({ Screen: 'Screen' }));
jest.mock('react-native-unistyles', () => ({
  StyleSheet: { create: () => ({}) },
}));

function review() {
  const states: unknown[] = [];
  let cursor = 0;
  (useState as jest.Mock).mockImplementation((initial: unknown) => {
    const index = cursor++;
    if (!(index in states)) states[index] = initial;
    return [states[index], (value: unknown) => (states[index] = value)];
  });
  const configure = jest.fn().mockResolvedValue(true);
  const snapshot = { reminderEnabled: false, revision: '41' };
  (useDiary as jest.Mock).mockReturnValue({ snapshot, configure });
  function render() {
    const buttons = new Map<string, any>();
    const visit = (node: any) => {
      if (Array.isArray(node)) node.forEach(visit);
      else if (node?.props) {
        if (node.props.label) buttons.set(node.props.label, node.props);
        visit(node.props.children);
      }
    };
    cursor = 0;
    visit(
      ProtectionToolScreen({
        tool: 'Breaks',
        onBack: jest.fn(),
        onSchedules: jest.fn(),
        suggestedBreak: true,
      }),
    );
    return buttons;
  }
  return { configure, snapshot, render };
}

test('reflection suggestion saves only after an explicit review and Apply', async () => {
  const { render, configure } = review();
  expect(render().has('Apply suggested break')).toBe(false);
  render().get('Review suggested break').onPress();
  expect(configure).not.toHaveBeenCalled();
  await render().get('Apply suggested break').onPress();
  expect(configure).toHaveBeenCalledWith('reminder', true, 30, 15, '41');
});

test('a refresh fences a stale suggestion and an enabled rule has no apply control', () => {
  const { render, configure, snapshot } = review();
  render().get('Review suggested break').onPress();
  snapshot.revision = '42';
  expect(render().get('Apply suggested break').disabled).toBe(true);
  snapshot.reminderEnabled = true;
  expect(render().has('Apply suggested break')).toBe(false);
  expect(configure).not.toHaveBeenCalled();
});
