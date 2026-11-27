import { useState } from 'react';
import { useDiary } from '../diary';
import { BudgetScreen } from './BudgetScreen';
import { BudgetProgress } from './BudgetProgress';
import { useLanguage } from '../../localization/LanguageContext';

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useMemo: (create: () => unknown) => create(),
  useState: jest.fn(),
}));
jest.mock('../diary', () => ({ useDiary: jest.fn() }));
jest.mock('../../localization/LanguageContext', () => ({
  useLanguage: jest.fn(() => ({ language: 'en' })),
}));
jest.mock('../../ui/Kit', () => ({
  Body: 'Body',
  Button: 'Button',
  Card: 'Card',
  Stepper: 'Stepper',
  ToggleRow: 'ToggleRow',
  Title: 'Title',
}));
jest.mock('../../ui/Screen', () => ({ Screen: 'Screen' }));

function props(tree: any): Record<string, any>[] {
  if (Array.isArray(tree)) return tree.flatMap(props);
  if (!tree?.props) return [];
  return [tree.props, ...props(tree.props.children)];
}

function screen() {
  const states: unknown[] = [];
  let cursor = 0;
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
  const configure = jest.fn().mockResolvedValue(true);
  const state = {
    snapshot: {
      revision: '12',
      budget: {
        enabled: false,
        count: 100,
        todayCount: '0',
        day: '2026-11-23',
        available: false,
      },
    },
    busy: false,
    error: null,
    configure,
    refresh: jest.fn(),
  };
  (useDiary as jest.Mock).mockImplementation(() => state);
  const render = () => {
    cursor = 0;
    const nodes = props(BudgetScreen({ onBack: jest.fn() }));
    return (name: string) => {
      const node = nodes.find(
        item => item.label === name || item.title === name,
      );
      if (!node) throw new Error(`Missing control ${name}`);
      return node;
    };
  };
  return { render, state, configure };
}

test('budget edits require review and explicit save, retaining the draft revision across refreshes', async () => {
  const app = screen();
  expect(app.render()('Review budget').disabled).toBe(true);
  app.render()('Use a daily video budget').onChange(true);
  app.render()('Daily budget').onChange(75);
  app.state.snapshot.revision = '13';
  app.state.snapshot.budget.count = 250;
  app.render()('Review budget').onPress();
  expect(app.configure).not.toHaveBeenCalled();
  app.configure.mockResolvedValueOnce(false);
  app.render()('Save daily budget').onPress();
  await Promise.resolve();
  expect(app.configure).toHaveBeenLastCalledWith('budget', true, 75, 15, '12');
  // A rejected/cancelled approval leaves the same review available.
  app.render()('Save daily budget').onPress();
  await Promise.resolve();
  expect(app.configure).toHaveBeenCalledTimes(2);
  expect(app.render()('Review budget').disabled).toBe(true);
});

test('discard returns to saved settings and busy controls cannot save', () => {
  const app = screen();
  app.render()('Use a daily video budget').onChange(true);
  app.render()('Discard budget changes').onPress();
  expect(app.render()('Use a daily video budget').value).toBe(false);
  expect(app.configure).not.toHaveBeenCalled();
  app.state.busy = true;
  expect(app.render()('Use a daily video budget').disabled).toBe(true);
  expect(app.render()('Review budget').disabled).toBe(true);
});

test('budget progress does not round large counts or treat missing availability as working protection', () => {
  expect(BudgetProgress({ budget: undefined })).toBeNull();
  const nodes = props(
    BudgetProgress({
      budget: {
        enabled: true,
        count: 100,
        todayCount: '9007199254740993',
        day: '2026-11-23',
        available: false,
      },
    }),
  );
  const text = nodes
    .flatMap(item => item.children)
    .filter(item => typeof item === 'string')
    .join(' ');
  expect(text).toContain('Your recorded total has reached this budget');
  expect(text).toContain('9,007,199,254,740,993 of 100 recorded');
  expect(text).toContain('Blocking is unavailable');
  expect(text).not.toMatch(/-9007|remaining/);
});

test('budget progress formats counts and the budget day in the chosen language', () => {
  (useLanguage as jest.Mock).mockReturnValueOnce({ language: 'bn' });
  const text = props(
    BudgetProgress({
      budget: {
        enabled: true,
        count: 100,
        todayCount: '97',
        day: '2026-11-23',
        available: true,
      },
    }),
  )
    .flatMap(item => item.children)
    .filter(item => typeof item === 'string')
    .join(' ');
  expect(text).toContain('১০০টির মধ্যে ৯৭টি নথিভুক্ত');
  expect(text).toContain('ভিডিও বরাদ্দের বাকি সংখ্যা: ৩');
  expect(text).toMatch(/২৩.*২০২৬/);
});
