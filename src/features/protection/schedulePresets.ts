/** Editable timing suggestions only; apps, scope and activation stay explicit. */
export const schedulePresets = [
  {
    name: 'Bedtime',
    detail: '10 PM–7 AM daily (ends next day)',
    days: 127,
    startMinute: 22 * 60,
    endMinute: 7 * 60,
  },
  {
    name: 'Study',
    detail: '4–6 PM on weekdays',
    days: 31,
    startMinute: 16 * 60,
    endMinute: 18 * 60,
  },
  {
    name: 'Work',
    detail: '9 AM–5 PM on weekdays',
    days: 31,
    startMinute: 9 * 60,
    endMinute: 17 * 60,
  },
] as const;
