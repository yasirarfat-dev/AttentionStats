import { useState } from 'react';
import {
  I18nManager,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import {
  interpolate,
  languageTag,
  messages,
  type AppLanguage,
} from '../../localization/catalog';
import { localeFormats } from '../../localization/localeFormats';
import { insetOutline, usesOutlinedSurfaces } from '../../ui/customPalette';
import { Caption, Divider } from '../../ui/Kit';
import { shiftDate } from './dateRange';
import { maxCount, type weeklyReflection } from './weeklyReflection';

type Reflection = ReturnType<typeof weeklyReflection>;

export function WeekStartControl({
  value,
  onChange,
  language,
}: {
  value: number;
  onChange: (day: number) => void;
  language: AppLanguage;
}) {
  const copy = messages(language);
  const date = shiftDate('2000-01-02', value); // A Sunday, for weekday names only.
  const format = (weekday: 'short' | 'long') =>
    interpolate(copy.weekStarts, {
      day: civilFormatter(language, { weekday })(date),
    });
  return (
    <View style={styles.weekStart}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={copy.earlierStartDay}
        onPress={() => onChange((value + 6) % 7)}
        style={({ pressed }) => [styles.arrow, pressed && styles.arrowPressed]}
      >
        <Text allowFontScaling={false} style={styles.arrowText}>
          {I18nManager.isRTL ? '›' : '‹'}
        </Text>
      </Pressable>
      <Text
        accessibilityLabel={format('long')}
        accessibilityLiveRegion="polite"
        style={styles.weekStartLabel}
      >
        {format('short')}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={copy.laterStartDay}
        onPress={() => onChange((value + 1) % 7)}
        style={({ pressed }) => [styles.arrow, pressed && styles.arrowPressed]}
      >
        <Text allowFontScaling={false} style={styles.arrowText}>
          {I18nManager.isRTL ? '‹' : '›'}
        </Text>
      </Pressable>
    </View>
  );
}

export function WeeklyTotals({
  trend,
  comparison,
  language,
}: {
  trend: Reflection['trend'];
  comparison: string;
  language: AppLanguage;
}) {
  const copy = messages(language);
  const format = localeFormats(language);
  const shortDate = civilFormatter(language, {
    month: 'short',
    day: 'numeric',
  });
  const max = Number(maxCount(trend.map(week => week.videos)));
  return (
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.heading}>
        {copy.weeklyVideoTotals}
      </Text>
      <Caption>{comparison}</Caption>
      {trend.length > 1 && (
        <View style={styles.weekList}>
          {trend.map((week, index) => {
            const value = format.count(week.videos);
            const latest = index === 0;
            return (
              <View
                key={week.start}
                accessible
                accessibilityLabel={`${latest ? `${copy.latestWeek}, ` : ''}${format.range(week.start, week.end)}, ${value} ${copy.recordedVideos}`}
                style={styles.week}
              >
                <View style={styles.line}>
                  <Text style={[styles.weekDate, latest && styles.strong]}>
                    {shortDate(week.start)} – {shortDate(week.end)}
                  </Text>
                  <Text style={[styles.count, latest && styles.accentText]}>
                    {value}
                  </Text>
                </View>
                <View style={styles.track}>
                  <View
                    style={[
                      styles.weekFill,
                      latest && styles.accentFill,
                      {
                        width: `${max ? (Number(week.videos) / max) * 100 : 0}%`,
                      },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

export function DailyPattern({
  current,
  previous,
  language,
}: {
  current: Reflection['current']['daily'];
  previous?: Reflection['previous']['daily'];
  language: AppLanguage;
}) {
  const [selected, setSelected] = useState<number>();
  const copy = messages(language);
  const format = localeFormats(language);
  const { width, fontScale } = useWindowDimensions();
  const weekday = civilFormatter(language, {
    weekday: width / fontScale < 345 ? 'narrow' : 'short',
  });
  const dayLabel = civilFormatter(language, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const largestDay = maxCount(current.map(day => day.videos));
  const active =
    selected ?? current.findIndex(day => day.videos === largestDay);
  const max = Math.max(
    Number(largestDay),
    Number(maxCount(previous?.map(day => day.videos) ?? [])),
  );
  const height = (count: string) =>
    count === '0' ? 0 : Math.max(3, (Number(count) / max) * 64);
  const chosen = current[active]!;
  const earlier = previous?.[active];
  return (
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.heading}>
        {copy.dayByDay}
      </Text>
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, styles.accentFill]} />
          <Caption>{copy.latestWeek}</Caption>
        </View>
        {previous && (
          <View style={styles.legendItem}>
            <View style={styles.dot} />
            <Caption>{copy.previousWeekLabel}</Caption>
          </View>
        )}
      </View>
      <View style={styles.columns}>
        {current.map((day, index) => {
          const older = previous?.[index];
          const latestLabel = `${dayLabel(day.date)}, ${copy.latestWeek}, ${format.count(day.videos)} ${copy.recordedVideos}`;
          const olderLabel = older
            ? `, ${copy.previousWeekLabel}, ${format.count(older.videos)} ${copy.recordedVideos}`
            : '';
          return (
            <Pressable
              key={day.date}
              accessibilityRole="button"
              accessibilityLabel={latestLabel + olderLabel}
              accessibilityState={{ selected: active === index }}
              onPress={() => setSelected(index)}
              style={[styles.column, active === index && styles.activeDay]}
            >
              <View style={styles.bars}>
                <View
                  style={[
                    styles.bar,
                    styles.accentFill,
                    { height: height(day.videos) },
                  ]}
                />
                {older && (
                  <View
                    style={[styles.bar, { height: height(older.videos) }]}
                  />
                )}
              </View>
              <Text
                maxFontSizeMultiplier={1.35}
                style={[styles.weekday, active === index && styles.accentText]}
              >
                {weekday(day.date)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Divider />
      <View style={styles.line} importantForAccessibility="no-hide-descendants">
        <Text style={styles.weekDate}>{dayLabel(chosen.date)}</Text>
        <View style={styles.legend}>
          <Text style={[styles.count, styles.accentText]}>
            {format.count(chosen.videos)}
          </Text>
          {earlier && (
            <Text style={styles.earlierCount}>
              {format.count(earlier.videos)}
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}

function civilFormatter(
  language: AppLanguage,
  options: Intl.DateTimeFormatOptions,
) {
  const formatter = new Intl.DateTimeFormat(languageTag(language), {
    ...options,
    timeZone: 'UTC',
  });
  return (day: string) => formatter.format(new Date(`${day}T12:00:00Z`));
}

const styles = StyleSheet.create(theme => ({
  weekStart: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  weekStartLabel: {
    flex: 1,
    textAlign: 'center',
    color: theme.text,
    fontSize: 14,
    fontWeight: '600',
  },
  arrow: {
    width: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Math.max(0, theme.corners - 8),
    backgroundColor: usesOutlinedSurfaces(theme)
      ? theme.control
      : theme.surfaceAlt,
    ...insetOutline(theme),
  },
  arrowPressed: { opacity: 0.72 },
  arrowText: { color: theme.accent, fontSize: 26, fontWeight: '500' },
  panel: {
    gap: 8,
    padding: 12,
    borderRadius: Math.max(0, theme.corners - 6),
    backgroundColor: theme.surfaceAlt,
    ...insetOutline(theme),
  },
  heading: { color: theme.text, fontSize: 16, fontWeight: '700' },
  weekList: { gap: 8, paddingTop: 4 },
  week: { gap: 4 },
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 4,
  },
  weekDate: { color: theme.muted, fontSize: 13, flexShrink: 1 },
  strong: { color: theme.text, fontWeight: '600' },
  count: {
    color: theme.text,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  earlierCount: {
    color: theme.muted,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  accentText: { color: theme.accent },
  track: { height: 5, backgroundColor: theme.track, borderRadius: 3 },
  weekFill: { height: '100%', backgroundColor: theme.faint, borderRadius: 3 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
  },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: theme.faint },
  columns: { flexDirection: 'row' },
  column: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 5,
    gap: 5,
    alignItems: 'center',
    borderRadius: 8,
  },
  activeDay: {
    backgroundColor: usesOutlinedSurfaces(theme)
      ? theme.control
      : theme.accentSoft,
  },
  bars: {
    height: 64,
    width: '75%',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    gap: 2,
  },
  bar: {
    flex: 1,
    maxWidth: 12,
    backgroundColor: theme.faint,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  accentFill: { backgroundColor: theme.accent },
  weekday: {
    color: theme.muted,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
}));
