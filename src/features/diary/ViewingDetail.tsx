import { useMemo } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { useLanguage } from '../../localization/LanguageContext';
import { interpolate, messages } from '../../localization/catalog';
import { localeFormats } from '../../localization/localeFormats';
import type { DiarySnapshot } from '../../platform/diaryStatus';
import { Body, Card, Stat, StatDivider } from '../../ui/Kit';
import { viewingSummary } from './viewingSummary';

/** Media type, advertising and playback are separate facets; totals must not be added together. */
export function ViewingDetail({
  days,
  scope,
  measurementEnabled,
  loading = false,
  unavailable = false,
}: {
  days: DiarySnapshot['days'];
  scope?: string;
  measurementEnabled?: boolean;
  loading?: boolean;
  unavailable?: boolean;
}) {
  const { language } = useLanguage();
  const copy = messages(language);
  const format = useMemo(() => localeFormats(language), [language]);
  const { width, fontScale } = useWindowDimensions();
  const stacked = width / fontScale < 330;
  const rowStyle = [styles.row, stacked && styles.stacked];
  const summary = viewingSummary(days);
  // Retain measured zero and historical facts; don't advertise unqualified metrics as empty tiles.
  const hasPlayback = [
    summary.watches,
    summary.completions,
    summary.playbackMs,
    summary.visits,
  ].some(value => value !== null);
  const count = (value: string | null) =>
    value === null ? '—' : format.count(value);
  const status = unavailable
    ? copy.viewingDetailsUnavailable
    : loading
      ? copy.loadingViewingDetails
      : hasPlayback && measurementEnabled === false
        ? copy.savedPlaybackOff
        : null;
  return (
    <>
      <Card
        title={copy.viewingDetails}
        infoAccessibilityLabel={interpolate(copy.aboutSection, {
          title: copy.viewingDetails,
        })}
        scope={scope}
        info={hasPlayback ? copy.viewingPlaybackInfo : copy.viewingDetailsInfo}
      >
        {status && <Body muted>{status}</Body>}
        <View style={rowStyle}>
          <Stat value={count(summary.photos)} label={copy.photosEncountered} />
          {!stacked && <StatDivider />}
          <Stat value={count(summary.ads)} label={copy.adsEncountered} />
        </View>
        {hasPlayback && (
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
        {hasPlayback && (
          <View style={rowStyle}>
            <Stat
              value={format.duration(
                summary.playbackMs === null ? null : Number(summary.playbackMs),
              )}
              label={copy.confirmedPlayback}
            />
            {!stacked && <StatDivider />}
            <Stat value={count(summary.visits)} label={copy.measuredVisits} />
          </View>
        )}
      </Card>
    </>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 16, justifyContent: 'space-between' },
  stacked: { flexDirection: 'column' },
});
