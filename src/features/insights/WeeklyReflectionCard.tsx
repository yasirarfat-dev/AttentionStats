import { Text, View, useWindowDimensions } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { useMMKVNumber } from 'react-native-mmkv';
import { reelsSources } from '../../platform/reelsSources';
import {
  Body,
  Button,
  Caption,
  Card,
  Divider,
  Explanation,
  Row,
} from '../../ui/Kit';
import { AppIcon } from '../../ui/Charts';
import {
  insetOutline,
  OUTLINE_WIDTH,
  usesOutlinedSurfaces,
} from '../../ui/customPalette';
import {
  interpolate,
  messages,
  type AppLanguage,
} from '../../localization/catalog';
import { localeFormats } from '../../localization/localeFormats';
import { sourceIcon, useAppIcons, useHistoryPage } from '../diary';
import { DEFAULT_WEEK_START, weeklyReflection } from './weeklyReflection';
import { WeeklyReminderSetting } from './WeeklyReminderSetting';
import {
  DailyPattern,
  WeeklyTotals,
  WeekStartControl,
} from './ReflectionTrends';

export function WeeklyReflectionCard({
  expanded,
  onToggle,
  onBreaks,
  language = 'en',
}: {
  expanded: boolean;
  onToggle: () => void;
  onBreaks: () => void;
  language?: AppLanguage;
}) {
  const copy = messages(language);
  return (
    <Card padded={false}>
      <Row
        icon="chart"
        title={copy.weeklyReflection}
        expanded={expanded}
        onPress={onToggle}
      />
      {expanded && (
        <>
          <Divider />
          <View style={styles.contents}>
            <ReflectionSummary onBreaks={onBreaks} language={language} />
            <Divider />
            <WeeklyReminderSetting language={language} />
          </View>
        </>
      )}
    </Card>
  );
}

function ReflectionSummary({
  onBreaks,
  language,
}: {
  onBreaks: () => void;
  language: AppLanguage;
}) {
  const copy = messages(language);
  const format = localeFormats(language);
  const { fontScale, width } = useWindowDimensions();
  const stackMetrics = width / fontScale < 320;
  const [savedWeekStart, setWeekStart] = useMMKVNumber('reflectionWeekStart');
  const weekStart =
    savedWeekStart !== undefined &&
    Number.isInteger(savedWeekStart) &&
    savedWeekStart >= 0 &&
    savedWeekStart < 7
      ? savedWeekStart
      : DEFAULT_WEEK_START;
  // Reuse the bounded, memory-only Month query. Reading starts only when opened.
  const { history, error, busy, refresh } = useHistoryPage(
    true,
    '',
    '',
    '',
    30,
    30,
  );
  const reflection = history
    ? weeklyReflection(history.snapshot.days, history.throughDay, weekStart)
    : null;
  const current = reflection?.current;
  const difference =
    reflection?.difference == null ? null : BigInt(reflection.difference);
  const comparison =
    difference === null
      ? null
      : difference === 0n
        ? copy.sameEncounters
        : interpolate(
            difference < 0n ? copy.fewerEncounters : copy.moreEncounters,
            {
              count: format.count(
                (difference < 0n ? -difference : difference).toString(),
              ),
            },
          );
  const icons = useAppIcons(
    current?.topSources.map(key => reelsSources[key].packageName) ?? [],
  );
  const previous = reflection?.previous;
  const videoCount = current && format.count(current.videos);
  const surfaceTime = format.duration(
    current?.reelsMs == null ? null : Number(current.reelsMs),
  );
  const hasHighlights =
    current && (current.topSources.length > 0 || current.peakHours.length > 0);
  return (
    <>
      <WeekStartControl
        value={weekStart}
        onChange={day =>
          setWeekStart(day === DEFAULT_WEEK_START ? undefined : day)
        }
        language={language}
      />
      {current && (
        <Explanation compact title={format.range(current.start, current.end)}>
          {interpolate(copy.reflectionInfo, {
            zone: history?.zone ?? copy.historyZone,
          })}
        </Explanation>
      )}
      {error && (
        <View style={styles.status} accessibilityLiveRegion="polite">
          <Body>{copy.reflectionError}</Body>
          {history && <Body muted>{copy.retainedReflection}</Body>}
          <Button
            label={copy.retryReflection}
            variant="tonal"
            disabled={busy}
            onPress={() => void refresh()}
          />
        </View>
      )}
      {!history && !error && (
        <View style={styles.status} accessibilityLiveRegion="polite">
          <Body muted>{copy.loadingReflection}</Body>
        </View>
      )}
      {current && !current.available && (
        <View style={styles.status}>
          <Body muted>{copy.weekUnavailable}</Body>
        </View>
      )}
      {reflection && current?.available && (
        <>
          <View style={[styles.overview, !stackMetrics && styles.overviewRow]}>
            <View
              accessible
              accessibilityLabel={`${copy.recordedVideos}, ${videoCount}`}
              style={[
                styles.metric,
                styles.primaryMetric,
                !stackMetrics && styles.rowMetric,
              ]}
            >
              <Text
                style={[styles.metricValue, styles.primaryValue]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {videoCount}
              </Text>
              <View style={styles.metricDivider} />
              <Text style={styles.metricLabel}>{copy.recordedVideos}</Text>
            </View>
            <View
              accessible
              accessibilityLabel={`${copy.recordedTime}, ${current.reelsMs === null ? copy.todayUnavailable : surfaceTime}`}
              style={[styles.metric, !stackMetrics && styles.rowMetric]}
            >
              <Text
                style={styles.metricValue}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {surfaceTime}
              </Text>
              <View style={styles.metricDivider} />
              <Text style={styles.metricLabel}>{copy.recordedTime}</Text>
            </View>
          </View>
          <WeeklyTotals
            trend={reflection.trend}
            comparison={comparison ?? copy.comparisonUnavailable}
            language={language}
          />
          <DailyPattern
            key={current.start}
            current={current.daily}
            previous={previous?.available ? previous.daily : undefined}
            language={language}
          />
          <Caption>{copy.collectionGaps}</Caption>
          {hasHighlights && (
            <View style={styles.highlights}>
              {current.topSources.map((key, index) => (
                <View key={key}>
                  {index > 0 && <Divider />}
                  <Row
                    leading={
                      <AppIcon
                        uri={sourceIcon(icons, key)}
                        mark={reelsSources[key].mark}
                        color={reelsSources[key].color}
                        size={34}
                      />
                    }
                    title={reelsSources[key].name}
                    detail={
                      current.topSources.length > 1
                        ? copy.tiedTopSource
                        : copy.topSource
                    }
                  />
                </View>
              ))}
              {current.peakHours.length > 0 && (
                <>
                  {current.topSources.length > 0 && <Divider />}
                  <Row
                    icon="clock"
                    title={interpolate(copy.peakHours, {
                      hours: current.peakHours.map(format.hour).join(', '),
                      count: format.count(current.peak),
                    })}
                  />
                </>
              )}
            </View>
          )}
          <Button
            label={copy.reviewBreaks}
            variant="tonal"
            onPress={onBreaks}
          />
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create(theme => ({
  contents: { paddingHorizontal: 12, paddingVertical: 14, gap: 14 },
  status: {
    gap: 8,
    padding: 14,
    borderRadius: Math.max(0, theme.corners - 6),
    backgroundColor: theme.surfaceAlt,
    ...insetOutline(theme),
  },
  overview: {
    gap: 8,
  },
  overviewRow: { flexDirection: 'row' },
  metric: {
    gap: 6,
    minWidth: 0,
    padding: 12,
    borderRadius: Math.max(0, theme.corners - 6),
    backgroundColor: theme.surfaceAlt,
    ...insetOutline(theme),
  },
  primaryMetric: {
    backgroundColor: usesOutlinedSurfaces(theme) ? theme.surface : theme.tint,
  },
  rowMetric: { flex: 1 },
  metricLabel: { color: theme.muted, fontSize: 13, fontWeight: '500' },
  metricDivider: { height: OUTLINE_WIDTH, backgroundColor: theme.border },
  metricValue: {
    color: theme.text,
    fontSize: theme.numberSize + 6,
    lineHeight: theme.numberSize + 14,
    includeFontPadding: false,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  primaryValue: { color: theme.accent },
  highlights: {
    padding: 2,
    borderRadius: Math.max(0, theme.corners - 6),
    backgroundColor: theme.surfaceAlt,
    ...insetOutline(theme),
  },
}));
