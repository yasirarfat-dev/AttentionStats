import { useMemo, type ReactNode } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { useLanguage } from '../../localization/LanguageContext';
import { interpolate, messages } from '../../localization/catalog';
import { localeFormats } from '../../localization/localeFormats';
import type { DiarySnapshot } from '../../platform/diaryStatus';
import { reelsSources } from '../../platform/reelsSources';
import { AppIcon } from '../../ui/Charts';
import {
  Body,
  Card,
  Divider,
  Row,
  SectionTitle,
  Stat,
  StatDivider,
} from '../../ui/Kit';
import { sourceIcon } from './sourceIcons';
import { viewingSummary } from './viewingSummary';

/** Media type, advertising and playback are separate facets; totals must not be added together. */
export function ViewingDetail({
  days,
  scope,
  measurementEnabled,
  loading = false,
  unavailable = false,
  playbackOnly = false,
  icons = {},
}: {
  days: DiarySnapshot['days'];
  scope?: string;
  measurementEnabled?: boolean;
  loading?: boolean;
  unavailable?: boolean;
  playbackOnly?: boolean;
  icons?: Record<string, string>;
}) {
  const { language } = useLanguage();
  const copy = messages(language);
  const format = useMemo(() => localeFormats(language), [language]);
  const { width, fontScale } = useWindowDimensions();
  const stacked = width / fontScale < 300;
  const rowStyle = [styles.row, stacked && styles.stacked];
  const summary = viewingSummary(days);
  // Every closed video visit has a watch time: player timing where readable, else time on screen (ADR-153).
  const hasPlayback = summary.visits !== null && BigInt(summary.visits) > 0n;
  const showPlayback = hasPlayback || measurementEnabled === true;
  if (playbackOnly && !showPlayback) return null;
  const count = (value: string | null) =>
    value === null ? '—' : format.count(value);
  const duration = (value: string | null) =>
    format.duration(value === null ? null : Number(value));
  const info = showPlayback
    ? `${copy.viewingPlaybackInfo} ${copy.playbackDerivedInfo}`
    : copy.viewingDetailsInfo;
  const status = unavailable
    ? copy.viewingDetailsUnavailable
    : loading
      ? copy.loadingViewingDetails
      : null;
  /** Three aligned columns; an empty cell keeps the columns level across rows. */
  const grid = (cells: ReactNode[]) => (
    <View style={rowStyle}>
      {cells.map((cell, index) => (
        <View key={index} style={styles.cellWrap}>
          {index > 0 && !stacked && <StatDivider />}
          <View style={styles.cell}>{cell}</View>
        </View>
      ))}
    </View>
  );
  return (
    <Card
      title={copy.viewingDetails}
      infoAccessibilityLabel={interpolate(copy.aboutSection, {
        title: copy.viewingDetails,
      })}
      scope={scope}
      info={info}
    >
      {status && <Body muted>{status}</Body>}
      {!playbackOnly &&
        grid([
          <Stat
            compact
            centered={!stacked}
            value={count(summary.photos)}
            label={copy.photosEncountered}
          />,
          <Stat
            compact
            centered={!stacked}
            value={count(summary.ads)}
            label={copy.adsEncountered}
          />,
          null,
        ])}
      {showPlayback &&
        grid([
          <Stat
            compact
            centered={!stacked}
            value={duration(summary.playbackMs)}
            label={copy.confirmedPlayback}
          />,
          <Stat
            compact
            centered={!stacked}
            value={format.duration(summary.averagePlaybackMs)}
            label={copy.averageMeasuredPlayback}
          />,
          <Stat
            compact
            centered={!stacked}
            value={count(summary.completions)}
            label={copy.observedCompletions}
          />,
        ])}
      {showPlayback &&
        grid([
          <Stat
            compact
            centered={!stacked}
            value={count(summary.visits)}
            label={copy.measuredVisits}
          />,
          <Stat
            compact
            centered={!stacked}
            value={count(summary.watches)}
            label={copy.threeSecondWatches}
          />,
          <Stat
            compact
            centered={!stacked}
            value={
              summary.watchRate === null
                ? '—'
                : format.percent(summary.watchRate)
            }
            label={copy.threeSecondWatchRate}
          />,
        ])}
      {summary.playbackBySource.length > 0 && (
        <View style={styles.breakdown}>
          <Divider />
          <SectionTitle compact>{copy.playbackByApp}</SectionTitle>
          {summary.playbackBySource.map(
            ({ key, duration: ms, measured, watched, player }, index) => {
              const source = reelsSources[key];
              const value = duration(ms);
              const visits = interpolate(copy.todayStatValue, {
                label: copy.measuredVisits,
                value: count(measured),
              });
              const watches = interpolate(copy.todayStatValue, {
                label: copy.threeSecondWatches,
                value: count(watched),
              });
              const onScreen =
                measured !== null && BigInt(measured) > BigInt(player ?? '0')
                  ? BigInt(player ?? '0') > 0n
                    ? copy.watchPartlyOnScreen
                    : copy.watchTimedOnScreen
                  : null;
              const summaryLine = interpolate(copy.watchRowDetail, {
                visits: count(measured),
                watches: count(watched),
              });
              const detail = [summaryLine, onScreen]
                .filter(Boolean)
                .join(' · ');
              return (
                <View key={key}>
                  {index > 0 && <Divider />}
                  <Row
                    leading={
                      <AppIcon
                        uri={sourceIcon(icons, key)}
                        mark={source.mark}
                        color={source.color}
                        size={32}
                      />
                    }
                    title={source.name}
                    detail={detail}
                    value={value}
                    accessibilityLabel={[
                      source.name,
                      interpolate(copy.todayStatValue, {
                        label: copy.confirmedPlayback,
                        value,
                      }),
                      visits,
                      watches,
                      onScreen,
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  />
                </View>
              );
            },
          )}
        </View>
      )}
    </Card>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  stacked: { flexDirection: 'column' },
  cellWrap: { flex: 1, flexDirection: 'row', gap: 10, minWidth: 0 },
  cell: { flex: 1, minWidth: 0 },
  breakdown: { gap: 8 },
});
