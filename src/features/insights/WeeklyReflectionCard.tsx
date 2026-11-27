import { Text, View, useWindowDimensions } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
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
  interpolate,
  messages,
  type AppLanguage,
} from '../../localization/catalog';
import { localeFormats } from '../../localization/localeFormats';
import { sourceIcon, useAppIcons, useHistoryPage } from '../diary';
import { weeklyReflection } from './weeklyReflection';
import { WeeklyReminderSetting } from './WeeklyReminderSetting';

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
    ? weeklyReflection(history.snapshot.days, history.throughDay)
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
  const hasHighlights =
    current && (current.topSources.length > 0 || current.peakHours.length > 0);
  return (
    <>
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
      {current?.available && (
        <>
          <View style={[styles.overview, !stackMetrics && styles.overviewRow]}>
            <View
              style={[
                styles.metric,
                styles.primaryMetric,
                !stackMetrics && styles.rowMetric,
              ]}
            >
              <Text style={styles.metricLabel}>{copy.recordedVideos}</Text>
              <Text style={styles.primaryValue}>
                {format.count(current.videos)}
              </Text>
            </View>
            <View style={[styles.metric, !stackMetrics && styles.rowMetric]}>
              <Text style={styles.metricLabel}>{copy.recordedTime}</Text>
              <Text style={styles.secondaryValue}>
                {format.duration(
                  current.reelsMs === null ? null : Number(current.reelsMs),
                )}
              </Text>
            </View>
          </View>
          <View style={styles.comparison}>
            {previous?.available ? (
              <>
                <Caption>
                  {interpolate(copy.previousWeek, {
                    range: format.range(previous.start, previous.end),
                  })}
                </Caption>
                <View style={styles.previousMetric}>
                  <Text style={styles.metricLabel}>{copy.previousVideos}</Text>
                  <Text style={styles.previousValue}>
                    {format.count(previous.videos)}
                  </Text>
                </View>
                <Body>{comparison}</Body>
              </>
            ) : (
              <Body muted>{copy.comparisonUnavailable}</Body>
            )}
            <Caption>{copy.collectionGaps}</Caption>
          </View>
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
  },
  overview: {
    gap: 8,
  },
  overviewRow: { flexDirection: 'row' },
  metric: {
    gap: 6,
    minWidth: 0,
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: Math.max(0, theme.corners - 6),
    backgroundColor: theme.surfaceAlt,
  },
  primaryMetric: { backgroundColor: theme.tint },
  rowMetric: { flex: 1 },
  metricLabel: { color: theme.muted, fontSize: 13, fontWeight: '500' },
  primaryValue: {
    color: theme.accent,
    fontSize: theme.numberSize + 6,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  secondaryValue: {
    color: theme.text,
    fontSize: theme.numberSize + 6,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  comparison: { gap: 6, paddingHorizontal: 4, paddingVertical: 2 },
  previousMetric: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 6,
  },
  previousValue: {
    color: theme.text,
    fontSize: 17,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  highlights: {
    padding: 2,
    borderRadius: Math.max(0, theme.corners - 6),
    backgroundColor: theme.surfaceAlt,
  },
}));
