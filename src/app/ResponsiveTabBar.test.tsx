import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import type { ReactElement } from 'react';
import { ResponsiveTabBar } from './ResponsiveTabBar';

jest.mock('react-native', () => ({
  Pressable: 'Pressable',
  Text: 'Text',
  View: 'View',
  useWindowDimensions: () => ({ width: 360, fontScale: 2 }),
}));
jest.mock('react-native-unistyles', () => ({
  StyleSheet: { create: () => ({}) },
  useUnistyles: () => ({ theme: {} }),
}));
jest.mock('@react-navigation/native', () => ({
  CommonActions: {
    navigate: (name: string, params: object) => ({
      type: 'NAVIGATE',
      payload: { name, params },
    }),
  },
}));

function tabs() {
  const emit = jest.fn(() => ({ defaultPrevented: false }));
  const dispatch = jest.fn();
  const routes = [
    { key: 'today', name: 'Today' },
    { key: 'protect', name: 'Protect', params: { screen: 'Overview' } },
  ];
  const bar = ResponsiveTabBar({
    state: { key: 'tabs', index: 0, routes },
    navigation: { emit, dispatch },
    insets: { left: 0, right: 0, top: 0, bottom: 16 },
    descriptors: {
      today: { options: { title: 'আজ' } },
      protect: { options: { title: 'সুরক্ষা' } },
    },
  } as unknown as BottomTabBarProps);
  type Tab = ReactElement<{
    accessibilityLabel: string;
    accessibilityState: { selected: boolean };
    onPress: () => void;
  }>;
  const [today, protect] = bar.props.children.props.children as [Tab, Tab];
  return { today: today.props, protect: protect.props, emit, dispatch };
}

test('selected tabs keep their localized label and repeated-press behavior at large text sizes', () => {
  const { today, emit, dispatch } = tabs();
  expect(today.accessibilityLabel).toBe('আজ');
  expect(today.accessibilityState.selected).toBe(true);
  today.onPress();
  expect(emit).toHaveBeenCalledWith({
    type: 'tabPress',
    target: 'today',
    canPreventDefault: true,
    data: { behavior: { scrollToTop: true, popToTop: true } },
  });
  expect(dispatch).not.toHaveBeenCalled();
});

test('a tab cancellation is respected and navigation keeps route parameters', () => {
  const { protect, emit, dispatch } = tabs();
  emit.mockReturnValueOnce({ defaultPrevented: true });
  protect.onPress();
  expect(dispatch).not.toHaveBeenCalled();
  protect.onPress();
  expect(dispatch).toHaveBeenCalledWith({
    type: 'NAVIGATE',
    payload: { name: 'Protect', params: { screen: 'Overview' } },
    target: 'tabs',
  });
});
