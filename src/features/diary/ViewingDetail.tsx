import { useMemo } from 'react';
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
  const stacked = width / fontScale < 330;
  const rowStyle = [styles.row, stacked && styles.stacked];
  const summary = viewingSummary(days);
  const hasPlayback = [
    summary.watches,
    summary.completions,
    summary.playbackMs,
    summary.visits,
  ].some(value => value !== null);
  const showPlayback = hasPlayback || measurementEnabled === true;
  if (playbackOnly && !showPlayback) return null;
  const count = (value: string | null) =>
    value === null ? '—' : format.count(value);
  const duration = (value: string | null) =>
    format.duration(value === null ? null : Number(value));
  const info =
    playbackOnly && hasPlayback
      ? `${copy.viewingPlaybackInfo} ${copy.playbackDerivedInfo}`
      : showPlayback
        ? copy.viewingPlaybackInfo
        : copy.viewingDetailsInfo;
  const status = unavailable
    ? copy.viewingDetailsUnavailable
    : loading
      ? copy.loadingViewingDetails
      : hasPlayback && measurementEnabled === false
        ? copy.savedPlaybackOff
        : null;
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
      {!playbackOnly && (
        <View style={rowStyle}>
          <Stat value={count(summary.photos)} label={copy.photosEncountered} />
          {!stacked && <StatDivider />}
          <Stat value={count(summary.ads)} label={copy.adsEncountered} />
        </View>
      )}
      {showPlayback && (
        <View style={rowStyle}>
          <Stat
            value={count(summary.watches)}
            label={copy.threeSecondWatches}
          />
          {!stacked && <StatDivider />}
          <Stat
            value={count(summary.completions)}
            label={copy.observedCompletions}
          />
        </View>
      )}
      {showPlayback && (
        <View style={rowStyle}>
          <Stat
            value={duration(summary.playbackMs)}
            label={copy.confirmedPlayback}
          />
          {!stacked && <StatDivider />}
          <Stat value={count(summary.visits)} label={copy.measuredVisits} />
        </View>
      )}
      {playbackOnly && hasPlayback && (
        <View style={rowStyle}>
          <Stat
            value={format.duration(summary.averagePlaybackMs)}
            label={copy.averageMeasuredPlayback}
          />
          {!stacked && <StatDivider />}
          <Stat
            value={
              summary.watchRate === null
                ? '—'
                : format.percent(summary.watchRate)
            }
            label={copy.threeSecondWatchRate}
          />
        </View>
      )}
      {playbackOnly && summary.playbackBySource.length > 0 && (
        <View style={styles.breakdown}>
          <Divider />
          <SectionTitle compact>{copy.playbackByApp}</SectionTitle>
          {summary.playbackBySource.map(
            ({ key, duration: ms, measured, watched }, index) => {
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
              return (
                <View key={key}>
                  {index > 0 && <Divider />}
                  <Row
                    leading={
                      <AppIcon
                        uri={sourceIcon(icons, key)}
                        mark={source.mark}
                        color={source.color}
                        size={36}
                      />
                    }
                    title={source.name}
                    detail={`${visits} · ${watches}`}
                    value={value}
                    accessibilityLabel={[
                      source.name,
                      interpolate(copy.todayStatValue, {
                        label: copy.confirmedPlayback,
                        value,
                      }),
                      visits,
                      watches,
                    ].join(', ')}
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
  row: { flexDirection: 'row', gap: 16, justifyContent: 'space-between' },
  stacked: { flexDirection: 'column' },
  breakdown: { gap: 8 },
});
