import { Children, isValidElement } from 'react';
import { FocusClock } from './FocusClock';

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useEffect: jest.fn(),
  useMemo: (create: () => unknown) => create(),
  useState: (initial: unknown) => [
    typeof initial === 'number' ? 0 : initial,
    jest.fn(),
  ],
}));
jest.mock('react-native', () => ({ Text: 'Text', View: 'View' }));
jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: 'Svg',
  Circle: 'Circle',
  Line: 'Line',
}));
jest.mock('react-native-unistyles', () => ({
  StyleSheet: { absoluteFillObject: {}, create: () => ({}) },
  useUnistyles: () => ({ theme: {} }),
}));
jest.mock('../../localization/LanguageContext', () => ({
  useLanguage: () => ({ language: 'bn' }),
}));

test('the focus ring shows Bengali digits and announces the rounded duration', () => {
  const view = FocusClock({ remainingMs: '125500', durationMs: '300000' });
  expect(view.props.accessibilityLabel).toBe(
    'বাকি সময়: ৩ মিনিট। প্রয়োজন হলে যেকোনো সময় শেষ করতে পারেন।',
  );
  const face = Children.toArray(view.props.children).find(
    child => isValidElement(child) && child.type === 'View',
  );
  if (!isValidElement<{ children: React.ReactNode }>(face))
    throw new Error('Focus clock face is missing');
  const values = Children.toArray(face.props.children).map(child =>
    isValidElement<{ children: string }>(child) ? child.props.children : child,
  );
  expect(values).toEqual(['২:০৬', 'বাকি সময়']);
});
