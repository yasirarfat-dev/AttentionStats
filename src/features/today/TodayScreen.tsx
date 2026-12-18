import { useMemo, useState } from 'react';
import { Text, View, useWindowDimensions } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import {
  reelsSources,
  reelsSourceKeys,
  type ReelsSourceKey,
} from '../../platform';
import type { DiarySnapshot } from '../../platform/diaryStatus';
import NativeDiary from '../../platform/specs/NativeDiary';
import { useLanguage } from '../../localization/LanguageContext';
import { interpolate, languageTag, messages } from '../../localization/catalog';
import { localeFormats } from '../../localization/localeFormats';
import { AppIcon, BarChart, StackedBar } from '../../ui/Charts';
import { compactCount, hourLabel } from '../../ui/format';
import { Icon } from '../../ui/Icon';
import {
  Body,
  Button,
  Card,
  Divider,
  InfoButton,
  Meter,
  Row,
} from '../../ui/Kit';
import type { QuickFocusRequest } from '../protection';
import { BudgetProgress } from '../protection';
import { PerspectiveCard } from '../perspective';
import { QuickActions, type QuickDestination } from './QuickActions';
import { Screen } from '../../ui/Screen';
import { SummaryGrid } from '../../ui/SummaryGrid';
import {
  sourceIcon,
  useAppIcons,
  useDiary,
  ViewingDetail,
  viewingSummary,
} from '../diary';
import {
  accessibilityReconnectNeeded,
  countingReady,
  useReels,
} from '../sources';

export type SourceDay = {
  key: ReelsSourceKey;
  videos: number;
  reelsMs: number;
  appMs: number;
  ads: number;
  photos: number;
  opens: string | null;
};

/** Per-source totals for one diary day. */
export function sourceDay(
  day: DiarySnapshot['days'][number] | undefined,
): SourceDay[] {
  return reelsSourceKeys.map(key => {
    const app = day?.apps.find(item => item.social === key);
    return {
      key,
      videos: Number(app?.videoCount ?? app?.reelsCount ?? 0),
      reelsMs: Number(app?.reelsMs ?? 0),
      appMs: Number(app?.appMs ?? 0),
      ads: Number(app?.adCount ?? 0),
      photos: Number(app?.photoCount ?? 0),
      opens: app?.appOpens ?? null,
    };
  });
}

export function TodayScreen({
  onSetup,
  onProtect,
  onQuickAction,
}: {
  onSetup: () => void;
  onProtect: () => void;
  onQuickAction: (
    destination: QuickDestination,
    quickStart?: QuickFocusRequest,
  ) => void;
}) {
  const { language } = useLanguage();
  const copy = messages(language);
  const format = useMemo(() => localeFormats(language), [language]);
  const visibleCount = (value: number) =>
    language === 'en'
      ? compactCount(String(value))
      : format.count(String(value));
  const { theme } = useUnistyles();
  const { width, fontScale } = useWindowDimensions();
  const stackedStats = width / fontScale < 330;
  const diary = useDiary(1);
  const reels = useReels();
  const [explainHero, setExplainHero] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const day = diary.snapshot?.days[0];
  const today = day ? [day] : [];
  const media = viewingSummary(today);
  const launches = day?.apps.some(app => app.appOpens !== null)
    ? day.apps.reduce((sum, app) => sum + Number(app.appOpens ?? 0), 0)
    : null;
  const sources = sourceDay(day);
  const videos = sources.reduce((sum, item) => sum + item.videos, 0);
  const reelsMs = sources.reduce((sum, item) => sum + item.reelsMs, 0);
  const session = Number(reels.snapshot?.session.count ?? 0);
  const breaks = Object.entries(day?.interventions ?? {})
    .filter(([key]) => key.startsWith('break.'))
    .reduce((sum, [, n]) => sum + n, 0);
  const hours = (day?.hours ?? []).map(Number);
  const maxHourCount = Math.max(...hours, 0);
  const formatHour = language === 'en' ? hourLabel : format.hour;
  const nowHour = new Date().getHours();
  const apps = useMemo(
    () =>
      (day?.apps ?? [])
        .filter(app => Number(app.appMs ?? 0) > 0)
        .sort((a, b) => Number(b.appMs) - Number(a.appMs)),
    [day],
  );
  const videoApps = (day?.apps ?? []).filter(
    app => app.social !== null && app.appMs !== null,
  );
  const videoAppMs =
    diary.snapshot?.usageEnabled &&
    diary.snapshot.usageGranted &&
    videoApps.length
      ? videoApps.reduce((sum, app) => sum + Number(app.appMs), 0)
      : null;
  const totalApp = apps.reduce((sum, app) => sum + Number(app.appMs ?? 0), 0);
  const recordedScreenTime =
    diary.snapshot?.usageEnabled &&
    diary.snapshot.usageGranted &&
    apps.length > 0
      ? totalApp
      : null;
  const visibleApps = showAll ? apps : apps.slice(0, 6);
  const icons = useAppIcons([
    ...reelsSourceKeys.map(key => reelsSources[key].packageName),
    ...visibleApps.map(app => app.packageName),
  ]);
  const installed = new Set(
    reels.snapshot?.sources.filter(s => s.installed).map(s => s.app),
  );
  /** Installed sources with nothing today share one quiet line instead of a full row each. */
  const quietSources = sources.filter(
    item =>
      installed.has(item.key) &&
      item.videos === 0 &&
      item.reelsMs <= 0 &&
      item.opens === null &&
      item.photos <= 0 &&
      item.ads <= 0 &&
      item.appMs <= 0,
  );
  const ready = countingReady(reels.snapshot);
  const reconnect = accessibilityReconnectNeeded(reels.snapshot);
  const date = new Date().toLocaleDateString(languageTag(language), {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <Screen
      title={copy.today}
      subtitle={date}
      headerAction={<QuickActions onNavigate={onQuickAction} />}
    >
      {reels.snapshot && !ready && (
        <Card tone="warn">
          <Text textBreakStrategy="balanced" style={styles.warnTitle}>
            {reconnect ? copy.countingDisconnected : copy.countingOff}
          </Text>
          <Body muted>
            {reconnect ? copy.reconnectCountingInfo : copy.setupCountingInfo}
          </Body>
          <Button
            label={reconnect ? copy.reconnectAccessibility : copy.finishSetup}
            onPress={reconnect ? () => reels.openAccessibility() : onSetup}
          />
        </Card>
      )}

      <BudgetProgress
        budget={diary.snapshot?.budget}
        onReview={() => onQuickAction('Budget')}
      />
      <Card tone="hero">
        <View style={styles.heroHeading}>
          <Text
            textBreakStrategy="balanced"
            accessibilityRole="header"
            style={styles.heroLabel}
          >
            {copy.dailySummary}
          </Text>
          <InfoButton
            inverse
            label={copy.dailySummary}
            accessibilityLabel={copy.aboutTodayStats}
            expanded={explainHero}
            onPress={() => setExplainHero(!explainHero)}
          />
        </View>
        <Text
          textBreakStrategy="balanced"
          style={styles.heroValue}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          accessibilityLabel={interpolate(copy.videoEncountersToday, {
            count: format.count(String(videos)),
          })}
        >
          {visibleCount(videos)}
        </Text>
        <Text
          textBreakStrategy="balanced"
          style={styles.heroLabel}
          importantForAccessibility="no"
        >
          {copy.videoEncountersLabel}
        </Text>
        <StackedBar
          parts={sources.map(item => ({
            key: item.key,
            value: item.videos,
            color: reelsSources[item.key].color,
          }))}
        />
        <SummaryGrid
          cells={[
            {
              key: 'session',
              value: visibleCount(session),
              label: copy.thisSession,
              accessibilityLabel: interpolate(copy.todayStatValue, {
                label: copy.thisSession,
                value: format.count(String(session)),
              }),
            },
            {
              key: 'onScreen',
              value: format.duration(reelsMs),
              label: copy.onScreen,
            },
            {
              key: 'breaks',
              value: visibleCount(breaks),
              label: breaks === 1 ? copy.oneBreak : copy.breaks,
              accessibilityLabel: interpolate(copy.todayStatValue, {
                label: copy.breaks,
                value: format.count(String(breaks)),
              }),
            },
            {
              key: 'photos',
              value: media.photos === null ? '—' : format.count(media.photos),
              label: copy.photosEncountered,
            },
            {
              key: 'ads',
              value: media.ads === null ? '—' : format.count(media.ads),
              label: copy.adsEncountered,
            },
            {
              key: 'launches',
              value: launches === null ? '—' : visibleCount(launches),
              label: copy.appLaunches,
              accessibilityLabel: interpolate(copy.todayStatValue, {
                label: copy.appLaunches,
                value:
                  launches === null
                    ? copy.todayUnavailable
                    : format.count(String(launches)),
              }),
            },
            {
              key: 'reelsApps',
              value: format.duration(videoAppMs),
              label: copy.reelsApps,
            },
            {
              key: 'screen',
              value: format.duration(recordedScreenTime),
              label: copy.screenTime,
            },

            {
              key: 'busiestHour',
              value:
                maxHourCount > 0
                  ? formatHour(hours.indexOf(maxHourCount))
                  : '—',
              label: copy.busiestHour,
            },
          ]}
        />
        {explainHero && (
          <Text textBreakStrategy="balanced" style={styles.heroNote}>
            {copy.todayStatsInfo}
          </Text>
        )}
      </Card>

      <ViewingDetail
        days={today}
        measurementEnabled={diary.snapshot?.measurePlayback}
        unavailable={Boolean(diary.error)}
        playbackOnly
        icons={icons}
      />
      <PerspectiveCard
        ms={reelsMs}
        videos={videos}
        seed={Math.floor(
          day
            ? Date.parse(`${day.day}T00:00:00Z`) / 86_400_000
            : Date.now() / 86_400_000,
        )}
      />
      <Card
        title={copy.reelsByApp}
        info={copy.reelsByAppInfo}
        infoAccessibilityLabel={interpolate(copy.aboutSection, {
          title: copy.reelsByApp,
        })}
        padded={false}
      >
        {sources
          .map(item => {
            const source = reelsSources[item.key];
            const metrics = [
              [
                'clock',
                item.reelsMs > 0 &&
                  interpolate(copy.sourceVideoTime, {
                    time: format.duration(item.reelsMs),
                  }),
              ],
              [
                'launch',
                item.opens !== null &&
                  interpolate(copy.appOpenCount, {
                    count: format.count(item.opens),
                  }),
              ],
              [
                'image',
                item.photos > 0 &&
                  interpolate(copy.sourceImages, {
                    count: format.count(String(item.photos)),
                  }),
              ],
              [
                'eye',
                item.ads > 0 &&
                  interpolate(copy.sourceAds, {
                    count: format.count(String(item.ads)),
                  }),
              ],
              [
                'phone',
                item.appMs > 0 &&
                  interpolate(
                    item.reelsMs > item.appMs
                      ? copy.sourceIncompleteTime
                      : copy.sourceAppTime,
                    {
                      time: format.duration(item.appMs),
                    },
                  ),
              ],
            ] as const;
            const hasMetrics = metrics.some(([, detail]) => detail);
            return { item, source, metrics, hasMetrics };
          })
          .filter(
            ({ item, hasMetrics }) =>
              (installed.has(item.key) || item.videos > 0 || hasMetrics) &&
              (item.videos > 0 || hasMetrics),
          )
          .map(({ item, source, metrics, hasMetrics }, index) => (
            <View key={item.key}>
              {index > 0 && <Divider />}
              <View
                style={styles.sourceRow}
                accessible
                accessibilityLabel={[
                  source.name,
                  interpolate(copy.todayStatValue, {
                    label: copy.videoEncountersLabel,
                    value: format.count(String(item.videos)),
                  }),
                  ...metrics.map(([, detail]) => detail),
                  !hasMetrics && item.videos === 0 && copy.sourceEmptyToday,
                ]
                  .filter(Boolean)
                  .join(', ')}
              >
                <View
                  style={[
                    styles.sourceHeading,
                    stackedStats && styles.sourceHeadingStacked,
                  ]}
                >
                  <AppIcon
                    uri={sourceIcon(icons, item.key)}
                    mark={source.mark}
                    color={source.color}
                  />
                  <Text
                    textBreakStrategy="balanced"
                    style={[
                      styles.sourceName,
                      stackedStats && styles.sourceNameStacked,
                    ]}
                  >
                    {source.name}
                  </Text>
                  <View
                    style={[
                      styles.sourceTotal,
                      stackedStats && styles.sourceTotalStacked,
                    ]}
                  >
                    <Text
                      textBreakStrategy="balanced"
                      style={styles.sourceCount}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {visibleCount(item.videos)}
                    </Text>
                    <View style={styles.sourceMetric}>
                      <Icon name="play" size={14} color={theme.muted} />
                      <Text
                        textBreakStrategy="balanced"
                        style={styles.sourceUnit}
                      >
                        {copy.videosLabel}
                      </Text>
                    </View>
                  </View>
                </View>
                {hasMetrics && (
                  <View style={styles.sourceDetails}>
                    {metrics.map(([icon, detail]) =>
                      detail ? (
                        <View key={icon} style={styles.sourceMetric}>
                          <Icon name={icon} size={14} color={theme.muted} />
                          <Text
                            textBreakStrategy="balanced"
                            style={styles.sourceDetail}
                          >
                            {detail}
                          </Text>
                        </View>
                      ) : null,
                    )}
                  </View>
                )}
                {!hasMetrics && item.videos === 0 && (
                  <Text
                    textBreakStrategy="balanced"
                    style={styles.sourceDetail}
                  >
                    {copy.sourceEmptyToday}
                  </Text>
                )}
              </View>
            </View>
          ))}
        {quietSources.length > 0 && (
          <View>
            {sources.length > quietSources.length &&
              sources.some(
                item =>
                  !quietSources.includes(item) &&
                  (item.videos > 0 ||
                    item.reelsMs > 0 ||
                    item.opens !== null ||
                    item.photos > 0 ||
                    item.ads > 0 ||
                    item.appMs > 0),
              ) && <Divider />}
            <View
              style={styles.quietRow}
              accessible
              accessibilityLabel={`${quietSources
                .map(item => reelsSources[item.key].name)
                .join(', ')}: ${copy.sourceEmptyToday}`}
            >
              <View style={styles.quietIcons}>
                {quietSources.map(item => (
                  <AppIcon
                    key={item.key}
                    uri={sourceIcon(icons, item.key)}
                    mark={reelsSources[item.key].mark}
                    color={reelsSources[item.key].color}
                    size={24}
                  />
                ))}
              </View>
              <Text textBreakStrategy="balanced" style={styles.sourceDetail}>
                {`${quietSources.map(item => reelsSources[item.key].name).join(', ')} · ${copy.sourceEmptyToday}`}
              </Text>
            </View>
          </View>
        )}
      </Card>

      <Card
        title={copy.yourDay}
        info={copy.yourDayInfo}
        infoAccessibilityLabel={interpolate(copy.aboutSection, {
          title: copy.yourDay,
        })}
      >
        <BarChart
          values={hours}
          highlight={nowHour}
          labels={[0, 6, 12, 18, 23].map(hour =>
            language === 'en' ? hourLabel(hour) : format.count(String(hour)),
          )}
          accessibilityLabel={
            maxHourCount > 0
              ? interpolate(copy.busiestVideoHour, {
                  hour: formatHour(hours.indexOf(maxHourCount)),
                })
              : copy.noVideosByHour
          }
        />
      </Card>

      <Card
        title={copy.screenTime}
        info={copy.screenTimeInfo}
        infoAccessibilityLabel={interpolate(copy.aboutSection, {
          title: copy.screenTime,
        })}
        padded={false}
      >
        {diary.snapshot && !diary.snapshot.usageEnabled ? (
          <View style={styles.padded}>
            <Button
              label={copy.enableScreenTime}
              variant="tonal"
              onPress={async () => {
                await diary.configure('usage', true);
                if (!diary.snapshot?.usageGranted)
                  await NativeDiary?.openUsageSettings();
              }}
            />
          </View>
        ) : (
          <>
            <Row
              leading={
                <View
                  style={styles.totalIcon}
                  importantForAccessibility="no-hide-descendants"
                >
                  <Icon name="layers" size={20} color={theme.accent} />
                </View>
              }
              title={copy.screenTimeTotal}
              accessibilityLabel={interpolate(copy.todayStatValue, {
                label: copy.screenTimeTotal,
                value:
                  recordedScreenTime === null
                    ? copy.todayUnavailable
                    : format.duration(recordedScreenTime),
              })}
              trailing={
                <View style={styles.meterBox}>
                  <Text style={styles.time} numberOfLines={1}>
                    {format.duration(recordedScreenTime)}
                  </Text>
                </View>
              }
            />
            {visibleApps.map(app => {
              const time = format.duration(Number(app.appMs));
              const opens =
                app.appOpens === null
                  ? undefined
                  : interpolate(copy.appOpenCount, {
                      count: format.count(app.appOpens),
                    });
              return (
                <View key={app.packageName}>
                  <Divider />
                  <Row
                    leading={
                      <AppIcon
                        uri={icons[app.packageName]}
                        mark={app.name.slice(0, 1).toUpperCase()}
                        color={theme.faint}
                        size={36}
                      />
                    }
                    title={app.name}
                    detail={opens}
                    accessibilityLabel={[app.name, time, opens]
                      .filter(Boolean)
                      .join(', ')}
                    trailing={
                      <View style={styles.meterBox}>
                        <Text style={styles.time} numberOfLines={1}>
                          {time}
                        </Text>
                        <Meter
                          value={
                            Number(app.appMs) /
                            Math.max(1, Number(apps[0]?.appMs ?? 1))
                          }
                          color={theme.accent}
                        />
                      </View>
                    }
                  />
                </View>
              );
            })}
            {apps.length > 6 && (
              <Button
                label={
                  showAll
                    ? copy.showFewerApps
                    : interpolate(copy.showAllApps, {
                        count: format.count(String(apps.length)),
                      })
                }
                variant="text"
                onPress={() => setShowAll(!showAll)}
              />
            )}
            {diary.snapshot && apps.length === 0 && (
              <View style={styles.padded}>
                <Body muted>
                  {diary.snapshot?.usageGranted
                    ? copy.noScreenTimeToday
                    : copy.usageAccessOff}
                </Body>
              </View>
            )}
          </>
        )}
      </Card>

      <Card tone="soft">
        <Row
          icon="heart"
          title={copy.gentleNudge}
          detail={copy.gentleNudgeDetail}
          onPress={onProtect}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create(theme => ({
  sourceRow: { paddingHorizontal: 12, paddingVertical: 12, gap: 6 },
  quietRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  quietIcons: { flexDirection: 'row', gap: 4 },
  sourceHeading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sourceHeadingStacked: { flexWrap: 'wrap' },
  sourceNameStacked: { flexBasis: '70%' },
  sourceTotalStacked: {
    flexBasis: '100%',
    maxWidth: '100%',
    paddingLeft: 52,
    flexWrap: 'wrap',
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  sourceName: {
    flex: 1,
    minWidth: 0,
    color: theme.text,
    fontSize: 16,
    fontWeight: '600',
  },
  sourceTotal: { alignItems: 'flex-end', maxWidth: '45%', gap: 2 },
  sourceDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 12,
    rowGap: 4,
  },
  sourceMetric: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
  },
  sourceDetail: {
    color: theme.muted,
    fontSize: 13,
    lineHeight: 20,
    flexShrink: 1,
  },
  sourceCount: {
    maxWidth: '100%',
    color: theme.text,
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  sourceUnit: { color: theme.muted, fontSize: 12, flexShrink: 1 },
  warnTitle: { color: theme.warn, fontSize: 17, fontWeight: '800' },
  heroHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroNote: { color: theme.heroMuted, fontSize: 13, lineHeight: 19 },
  heroLabel: {
    flex: 1,
    color: theme.heroMuted,
    fontSize: 15,
    fontWeight: '600',
  },
  heroValue: {
    color: theme.onHero,
    fontSize: 52,
    lineHeight: 58,
    fontWeight: '700',
    letterSpacing: -1.8,
    fontVariant: ['tabular-nums'],
  },
  padded: { padding: 12, gap: 10 },
  totalIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  meterBox: { width: 96, flexShrink: 0, gap: 6, alignItems: 'flex-end' },
  time: {
    textAlign: 'right',
    color: theme.text,
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
}));
