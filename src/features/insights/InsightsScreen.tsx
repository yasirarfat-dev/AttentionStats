import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { reelsSources } from '../../platform';
import NativeDiary from '../../platform/specs/NativeDiary';
import { dayPageEnd, fixedRange, shiftDate } from './dateRange';
import { Icon } from '../../ui/Icon';
import { AppIcon, BarChart, StackedBar } from '../../ui/Charts';
import { SummaryGrid } from '../../ui/SummaryGrid';
import {
  insetOutline,
  OUTLINE_WIDTH,
  usesOutlinedSurfaces,
} from '../../ui/customPalette';
import {
  calendarDate,
  duration,
  exactCount,
  hourLabel,
  sumCounts,
} from '../../ui/format';
import {
  Body,
  Button,
  Card,
  Divider,
  MetricLine,
  Row,
  Segmented,
  Stat,
  StatDivider,
  Title,
} from '../../ui/Kit';
import { Screen } from '../../ui/Screen';
import { PerspectiveCard } from '../perspective';
import {
  sourceIcon,
  useAppIcons,
  useHistoryPage,
  ViewingDetail,
} from '../diary';
import { AppHistoryExplorer, opens } from './AppHistoryExplorer';
import { WeeklyReflectionCard } from './WeeklyReflectionCard';
import { useLanguage } from '../../localization/LanguageContext';
import { interpolate, messages } from '../../localization/catalog';
import { localeFormats } from '../../localization/localeFormats';
import {
  historySummary,
  orderedDays,
  resolveDay,
  usageExplanation,
} from './historySummary';

function dateLabel(day: string, short = false) {
  return new Date(day + 'T12:00:00Z').toLocaleDateString('en', {
    timeZone: 'UTC',
    weekday: short ? 'short' : 'long',
    month: 'short',
    day: 'numeric',
    year: short ? undefined : 'numeric',
  });
}
const time = (value: string | null) =>
  duration(value === null ? null : Number(value));

export function InsightsScreen({ onBreaks }: { onBreaks: () => void }) {
  const { language } = useLanguage();
  const copy = messages(language);
  const format = useMemo(() => localeFormats(language), [language]);
  const civilDate = language === 'en' ? calendarDate : format.date;
  const scroll = useRef<ScrollViewInstance>(null);
  const explorerY = useRef(0);
  const pendingExplorer = useRef(false);
  const insets = useSafeAreaInsets();
  const toTop = () => scroll.current?.scrollTo({ y: 0, animated: false });
  const toExplorer = useCallback(
    () =>
      scroll.current?.scrollTo({
        y: Math.max(0, explorerY.current - insets.top - 16),
        animated: false,
      }),
    [insets.top],
  );
  const { theme } = useUnistyles();
  const [range, setRange] = useState<'7' | '30' | 'all'>('7');
  const [showReflection, setShowReflection] = useState(false);
  const [endDay, setEndDay] = useState('');
  const [dates, setDates] = useState({ start: '', end: '' });
  const [dateError, setDateError] = useState<
    'historyDateBeforeInstall' | 'historyDatePickerError' | null
  >(null);
  const [view, setView] = useState<'day' | 'app'>('day');
  const [selected, setSelected] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [showHours, setShowHours] = useState(false);
  const [showSources, setShowSources] = useState(false);
  const [pickingDay, setPickingDay] = useState(false);
  const dayPickerOpen = useRef(false);
  const lifetime = useHistoryPage(
    true,
    endDay,
    dates.start,
    dates.end,
    range === '7' ? 7 : 30,
    range === 'all' ? 0 : range === '7' ? 7 : 30,
  );
  const history = lifetime.history;
  const dayPickerContext = useRef('');
  dayPickerContext.current = `${range}|${view}|${history?.rangeStart}|${history?.rangeEnd}`;
  const diary = { ...lifetime, snapshot: history?.snapshot ?? null };
  const changeRange = (value: '7' | '30' | 'all') => {
    setRange(value);
    setEndDay('');
    setSelected(null);
    setShowAll(false);
    setDateError(null);
    setDates({ start: '', end: '' });
  };
  const pickDate = async (field: 'start' | 'end') => {
    if (!history) return;
    const today = history.throughDay;
    const size = range === '7' ? 7 : 30;
    const start = history.rangeStart!;
    const end = history.rangeEnd!;
    try {
      const chosen = await NativeDiary?.pickDate(
        field === 'start' ? copy.historyStartDate : copy.historyEndDate,
        field === 'start' ? start : end,
        field === 'start' ? history.earliestDay! : start,
        field === 'end' ? today : range === 'all' ? end : today,
      );
      if (!chosen) return;
      if (chosen < history.installDay!) {
        setDateError('historyDateBeforeInstall');
        return;
      }
      setDates(
        range === 'all'
          ? {
              start: field === 'start' ? chosen : start,
              end: field === 'end' ? chosen : end,
            }
          : fixedRange(chosen, size),
      );
      setEndDay('');
      setSelected(null);
      setShowAll(false);
      setDateError(null);
    } catch {
      setDateError('historyDatePickerError');
    }
  };
  const days = orderedDays(diary.snapshot?.days ?? []);
  const day = resolveDay(days, selected);
  useEffect(() => {
    if (
      !pendingExplorer.current ||
      !history ||
      (view === 'day' && day?.day !== selected)
    )
      return;
    const frame = requestAnimationFrame(() => {
      pendingExplorer.current = false;
      toExplorer();
    });
    return () => cancelAnimationFrame(frame);
  }, [history, day?.day, selected, view, toExplorer]);
  const summary = historySummary(days);
  const perspectiveStart = history?.rangeStart ?? days[0]?.day;
  const perspectiveEnd = history?.rangeEnd ?? days[days.length - 1]?.day;
  const allTimeVideos = history
    ? sumCounts(history.sources.map(source => source.videos))
    : null;
  const recordedTimes =
    history?.sources.flatMap(source =>
      source.reelsMs === null ? [] : [source.reelsMs],
    ) ?? [];
  const allTimeMs = recordedTimes.length ? sumCounts(recordedTimes) : null;
  // Summary card: every value covers the whole selected range (native range totals).
  const rangeVideos = allTimeVideos ?? summary.videos;
  const rangeMs = history ? allTimeMs : summary.reelsMs;
  const rangeTotals = history?.totals ?? null;
  const usageShown = Boolean(
    history?.snapshot.usageEnabled && history.snapshot.usageGranted,
  );
  const rangeLast =
    history?.rangeEnd && history.rangeEnd < history.throughDay
      ? history.rangeEnd
      : history?.throughDay;
  const rangeDays =
    history?.rangeStart && rangeLast
      ? Math.round(
          (Date.parse(`${rangeLast}T00:00:00Z`) -
            Date.parse(`${history.rangeStart}T00:00:00Z`)) /
            86_400_000,
        ) + 1
      : days.length;
  const rangeHours = (rangeTotals?.hours ?? []).map(Number);
  const busiestHour =
    rangeHours.length && Math.max(...rangeHours) > 0
      ? rangeHours.indexOf(Math.max(...rangeHours))
      : null;
  const daily = days.map(item => historySummary([item]));
  const detail = historySummary(day ? [day] : []);
  const dayScope = day ? calendarDate(day.day) : undefined;
  const selectedIndex = days.findIndex(item => item.day === day?.day);
  const hours = day?.hours.map(Number) ?? [];
  const peak =
    hours.length && Math.max(...hours) > 0
      ? hours.indexOf(Math.max(...hours))
      : null;
  const apps = [...(day?.apps ?? [])]
    .filter(app => app.appMs !== null || app.appOpens !== null)
    .sort((a, b) => Number(b.appMs ?? 0) - Number(a.appMs ?? 0));
  const visibleApps = showAll ? apps : apps.slice(0, 5);
  const sources = detail.sources
    .filter(source => BigInt(source.videos) > 0n || source.reelsMs !== null)
    .sort((a, b) =>
      BigInt(a.videos) === BigInt(b.videos)
        ? 0
        : BigInt(a.videos) > BigInt(b.videos)
          ? -1
          : 1,
    );
  const icons = useAppIcons([
    ...(history?.sources ?? sources).map(
      source => reelsSources[source.key].packageName,
    ),
    ...visibleApps.map(app => app.packageName),
  ]);
  const selectDay = (key: string) => {
    setSelected(key);
    setShowAll(false);
    setShowHours(false);
  };
  const exploreDay = (key: string) => {
    if (
      range === 'all' &&
      history &&
      (key < history.pageStart! || key > history.pageEnd!)
    ) {
      pendingExplorer.current = true;
      setEndDay(dayPageEnd(key, history.rangeEnd!));
    }
    selectDay(key);
  };
  const pickExploreDay = async () => {
    if (!history || !day || !NativeDiary || dayPickerOpen.current) return;
    const context = dayPickerContext.current;
    dayPickerOpen.current = true;
    setPickingDay(true);
    try {
      const chosen = await NativeDiary.pickDate(
        copy.historyExploreDay,
        day.day,
        history.rangeStart!,
        history.rangeEnd!,
      );
      if (!chosen || dayPickerContext.current !== context) return;
      if (chosen < history.rangeStart! || chosen > history.rangeEnd!) return;
      if (view === 'app') {
        pendingExplorer.current = chosen !== history.pageEnd;
        setEndDay(chosen);
        selectDay(chosen);
      } else exploreDay(chosen);
      setDateError(null);
    } catch {
      if (dayPickerContext.current === context)
        setDateError('historyDatePickerError');
    } finally {
      dayPickerOpen.current = false;
      setPickingDay(false);
    }
  };

  return (
    <Screen
      title={copy.insights}
      subtitle={copy.insightsSubtitle}
      scrollRef={scroll}
    >
      <WeeklyReflectionCard
        expanded={showReflection}
        onToggle={() => setShowReflection(value => !value)}
        onBreaks={onBreaks}
        language={language}
      />
      <Segmented
        label={copy.historyTimeRange}
        value={range}
        onChange={changeRange}
        options={[
          { value: '7', label: copy.historyWeek },
          { value: '30', label: copy.historyMonth },
          { value: 'all', label: copy.historyAllTime },
        ]}
      />
      {history && (
        <Card
          title={copy.historyDateRange}
          infoAccessibilityLabel={interpolate(copy.aboutSection, {
            title: copy.historyDateRange,
          })}
          info={interpolate(copy.historyDateRangeInfo, {
            date: civilDate(history.installDay!),
            zone: history.zone,
          })}
        >
          <View style={styles.rangeDates}>
            {(['start', 'end'] as const).map(field => {
              const start = field === 'start';
              const label = start ? copy.historyStartDate : copy.historyEndDate;
              const value = civilDate(
                start ? history.rangeStart! : history.rangeEnd!,
              );
              const disabled = !start && range !== 'all';
              return (
                <Pressable
                  key={field}
                  accessibilityRole="button"
                  accessibilityLabel={interpolate(copy.historyDateValue, {
                    label,
                    date: value,
                  })}
                  accessibilityState={{ disabled }}
                  disabled={disabled}
                  onPress={() => void pickDate(field)}
                  style={({ pressed }) => [
                    styles.dateField,
                    pressed && styles.datePressed,
                  ]}
                >
                  <View style={styles.dateHeading}>
                    <Icon name="clock" size={16} color={theme.muted} />
                    <Text
                      textBreakStrategy="balanced"
                      style={styles.dateFieldLabel}
                    >
                      {label}
                    </Text>
                  </View>
                  <Text
                    textBreakStrategy="balanced"
                    style={styles.dateFieldValue}
                  >
                    {value}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>
      )}
      {dateError && <Body>{copy[dateError]}</Body>}
      {endDay !== '' && (
        <Button
          label={copy.historyLatestDates}
          variant="text"
          disabled={diary.busy}
          onPress={() => {
            setEndDay('');
            setSelected(null);
            toTop();
          }}
        />
      )}
      {diary.error && (
        <Card
          tone="warn"
          title="History Couldn’t Refresh"
          info={`Troubleshooting code: ${diary.errorCode}. You can include this code when reporting a problem; it contains no history. Nothing is sent automatically.`}
        >
          <Body>{diary.busy ? 'Trying again…' : diary.error}</Body>
          {diary.snapshot && (
            <Body muted>Showing the last loaded observations.</Body>
          )}
          <Button
            label="Try again"
            variant="tonal"
            disabled={diary.busy}
            onPress={() => {
              void diary.refresh();
            }}
          />
        </Card>
      )}
      {!diary.snapshot && !diary.error && (
        <Card>
          <Body>Loading your history…</Body>
        </Card>
      )}
      {diary.snapshot && (
        <>
          <Card
            tone="hero"
            title="Summary"
            info={`Every value covers the whole selected range, not only the days in the explorer below. An encounter is a recognized visible item, not proof of watching. On screen is recorded short-video time, which overlaps whole-app time. Reels Apps and Screen Time are recorded whole-app time from Android usage data, for the profile Attention Stats runs in. App launches are observed entries and returns. Busiest hour counts every recorded media encounter by the hour of the day. Missing time is unknown; calendar dates are not coverage. Dates use ${diary.snapshot.zone}.`}
          >
            <Text
              textBreakStrategy="balanced"
              style={styles.heroValue}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
              accessibilityLabel={`${exactCount(rangeVideos)} video encounters in the selected range`}
            >
              {exactCount(rangeVideos)}
            </Text>
            <Text
              textBreakStrategy="balanced"
              style={styles.heroLabel}
              importantForAccessibility="no"
            >
              Video Encounters
            </Text>
            {history && (
              <StackedBar
                parts={history.sources.map(source => ({
                  key: source.key,
                  value: Number(source.videos),
                  color: reelsSources[source.key].color,
                }))}
              />
            )}
            <SummaryGrid
              cells={[
                {
                  key: 'average',
                  value:
                    rangeDays > 0
                      ? exactCount(
                          String(Math.round(Number(rangeVideos) / rangeDays)),
                        )
                      : '—',
                  label: 'Daily Average',
                  accessibilityLabel: `Daily average: ${rangeDays > 0 ? Math.round(Number(rangeVideos) / rangeDays) : 'unknown'} video encounters over ${rangeDays} days`,
                },
                {
                  key: 'onScreen',
                  value: time(rangeMs),
                  label: 'On Screen',
                },
                {
                  key: 'breaks',
                  value: rangeTotals ? exactCount(rangeTotals.breaks) : '—',
                  label: rangeTotals?.breaks === '1' ? 'Break' : 'Breaks',
                },
                {
                  key: 'photos',
                  value: rangeTotals ? exactCount(rangeTotals.photos) : '—',
                  label: 'Photos',
                },
                {
                  key: 'ads',
                  value: rangeTotals ? exactCount(rangeTotals.ads) : '—',
                  label: 'Ads',
                },
                {
                  key: 'launches',
                  value:
                    usageShown && rangeTotals?.appOpens != null
                      ? exactCount(rangeTotals.appOpens)
                      : '—',
                  label: 'App Launches',
                },
                {
                  key: 'reelsApps',
                  value: time(
                    usageShown ? (rangeTotals?.videoAppMs ?? null) : null,
                  ),
                  label: 'Reels Apps',
                },
                {
                  key: 'screen',
                  value: time(usageShown ? (rangeTotals?.appMs ?? null) : null),
                  label: 'Screen Time',
                },
                {
                  key: 'busiestHour',
                  value: busiestHour === null ? '—' : hourLabel(busiestHour),
                  label: 'Busiest Hour',
                },
              ]}
            />
            <Text textBreakStrategy="balanced" style={styles.heroNote}>
              {history?.rangeStart && history.rangeEnd
                ? `${calendarDate(history.rangeStart)} – ${calendarDate(history.rangeEnd)}`
                : `${days.length} days`}
            </Text>
          </Card>
          <PerspectiveCard
            ms={Number((history ? allTimeMs : summary.reelsMs) ?? 0)}
            videos={Number(allTimeVideos ?? summary.videos)}
            seed={
              (31 * Date.parse(`${perspectiveStart}T00:00:00Z`) +
                Date.parse(`${perspectiveEnd}T00:00:00Z`)) /
              86_400_000
            }
            rangeLabel={
              history?.rangeStart && history.rangeEnd
                ? `${calendarDate(history.rangeStart)} – ${calendarDate(history.rangeEnd)}`
                : undefined
            }
          />
          {history && (
            <>
              <Button
                label={
                  showSources ? 'Hide app breakdown' : 'Show app breakdown'
                }
                variant="text"
                onPress={() => setShowSources(value => !value)}
              />
              {showSources && (
                <Card
                  title="Range by Video App"
                  info="These counts and recorded surface times cover the full selected range. Source totals can combine supported app editions; they are separate from whole-app usage. Missing time remains unknown."
                  padded={false}
                >
                  {history.sources.map((source, index) => (
                    <View key={source.key}>
                      {index > 0 && <Divider />}
                      <Row
                        leading={
                          <AppIcon
                            uri={sourceIcon(icons, source.key)}
                            mark={reelsSources[source.key].mark}
                            color={reelsSources[source.key].color}
                            size={36}
                          />
                        }
                        title={reelsSources[source.key].name}
                        value={exactCount(source.videos)}
                        detail={`${time(source.reelsMs)} on screen`}
                        accessibilityLabel={`${reelsSources[source.key].name}, ${exactCount(source.videos)} video encounters, ${time(source.reelsMs)} recorded surface time in the selected range`}
                      />
                    </View>
                  ))}
                </Card>
              )}
            </>
          )}
          <View
            onLayout={event => {
              explorerY.current = event.nativeEvent.layout.y;
            }}
          >
            <Segmented
              label="Explore history"
              value={view}
              onChange={setView}
              options={[
                { value: 'day', label: 'By Day' },
                { value: 'app', label: 'By App' },
              ]}
            />
          </View>
          {view === 'app' ? (
            <>
              {history && range === 'all' && (
                <Card
                  title="App History Dates"
                  info={`App totals and daily rows cover only these ${days.length} dates, not the entire range above. Dates use ${history.zone}. Older and newer replace this window with at most 30 dates; choose end date replaces the window with up to 30 days ending on that date. Pages are never appended into a years-long list.`}
                >
                  <Title>
                    {calendarDate(history.pageStart!)} –{' '}
                    {calendarDate(history.pageEnd!)}
                  </Title>
                  <Button
                    label="Choose end date"
                    variant="tonal"
                    disabled={diary.busy || pickingDay}
                    onPress={() => void pickExploreDay()}
                  />
                  {(history.olderEnd !== null || history.newerEnd !== null) && (
                    <View style={styles.stats}>
                      <View style={styles.grow}>
                        <Button
                          label="Older dates"
                          variant="tonal"
                          disabled={diary.busy || history.olderEnd === null}
                          onPress={() => {
                            if (history.olderEnd) {
                              pendingExplorer.current = true;
                              setEndDay(history.olderEnd);
                              setSelected(null);
                            }
                          }}
                        />
                      </View>
                      <View style={styles.grow}>
                        <Button
                          label="Newer dates"
                          variant="tonal"
                          disabled={diary.busy || history.newerEnd === null}
                          onPress={() => {
                            if (history.newerEnd) {
                              pendingExplorer.current = true;
                              setEndDay(history.newerEnd);
                              setSelected(null);
                            }
                          }}
                        />
                      </View>
                    </View>
                  )}
                </Card>
              )}
              <AppHistoryExplorer
                days={days}
                zone={diary.snapshot.zone}
                usageStatus={diary.snapshot.usageStatus}
                onNavigate={toExplorer}
                onDay={key => {
                  selectDay(key);
                  setView('day');
                  toExplorer();
                }}
              />
            </>
          ) : (
            <View style={styles.dayGroup}>
              <Card
                title={copy.historyExploreDay}
                infoAccessibilityLabel={interpolate(copy.aboutSection, {
                  title: copy.historyExploreDay,
                })}
                info={`Choose a day for every detail in this outlined group. Screen time sums recorded whole-app time; video app time is its supported video-app subset, including non-video screens. Neither should be added to video-surface time. App opens are observed entries and returns, not unlock sessions. The chart covers the current page of up to 30 days, never the full years-long range. The all time calendar can jump across that range; previous and next replace the page when needed. Dates and hours use ${diary.snapshot.zone}. Today is still in progress; no saved encounters does not establish complete coverage.`}
              >
                <BarChart
                  values={daily.map(item => Number(item.videos))}
                  labels={days.map((item, index) =>
                    range === '7'
                      ? new Date(item.day + 'T12:00:00Z').toLocaleDateString(
                          'en',
                          { timeZone: 'UTC', weekday: 'narrow' },
                        )
                      : index % 7 === 0 || index === days.length - 1
                        ? item.day.slice(8)
                        : '',
                  )}
                  highlight={selectedIndex}
                  height={100}
                  accessibilityLabel={`Recorded video encounters over ${days.length} days. Choose a date below for exact counts.`}
                />
                {range === 'all' ? (
                  <>
                    <Button
                      label={
                        day
                          ? `Choose day (${calendarDate(day.day)})`
                          : 'Choose day'
                      }
                      variant="tonal"
                      disabled={!day || diary.busy || pickingDay}
                      onPress={() => void pickExploreDay()}
                    />
                  </>
                ) : (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator
                    accessibilityLabel="Choose a day"
                  >
                    <View style={styles.dates}>
                      {[...days].reverse().map(item => (
                        <Pressable
                          key={item.day}
                          accessibilityRole="button"
                          accessibilityState={{
                            selected: item.day === day?.day,
                          }}
                          accessibilityLabel={`${dateLabel(item.day)}, ${exactCount(historySummary([item]).videos)} video encounters`}
                          onPress={() => selectDay(item.day)}
                          style={[
                            styles.dateChip,
                            item.day === day?.day && styles.selectedDate,
                          ]}
                        >
                          <Text
                            textBreakStrategy="balanced"
                            style={styles.dateText}
                          >
                            {dateLabel(item.day, true)}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </ScrollView>
                )}
                {day && (
                  <>
                    <Title>{dateLabel(day.day)}</Title>
                    <Body muted>
                      {day.day === history?.throughDay
                        ? 'Today so far'
                        : 'Day insights'}
                    </Body>
                    <View style={styles.stats}>
                      <Stat
                        value={exactCount(detail.videos)}
                        label="Video encounters"
                      />
                      <StatDivider />
                      <Stat
                        value={time(detail.reelsMs)}
                        label="Video surface time"
                      />
                    </View>
                    <View style={styles.stats}>
                      <Stat value={time(detail.appMs)} label="Screen time" />
                      <StatDivider />
                      <Stat
                        value={
                          detail.appOpens === null
                            ? '—'
                            : exactCount(detail.appOpens)
                        }
                        label="App opens"
                      />
                    </View>
                    <View style={styles.stats}>
                      <Stat
                        value={time(detail.videoAppMs)}
                        label="Video app time"
                      />
                      <StatDivider />
                      <Stat
                        value={String(
                          Object.entries(day.interventions)
                            .filter(([key]) => key.startsWith('break.'))
                            .reduce((sum, [, count]) => sum + count, 0),
                        )}
                        label="Break reminders"
                      />
                    </View>
                    <Body muted>
                      {detail.appMs === null
                        ? 'Screen time unavailable'
                        : 'Recorded app time may be incomplete.'}
                    </Body>
                    <View style={styles.stats}>
                      <View style={styles.grow}>
                        <Button
                          label="Previous day"
                          compact
                          accessibilityLabel="Previous day"
                          variant="tonal"
                          disabled={
                            diary.busy ||
                            (range === 'all'
                              ? day.day <= history!.rangeStart!
                              : selectedIndex <= 0)
                          }
                          onPress={() => {
                            if (range === 'all')
                              exploreDay(shiftDate(day.day, -1));
                            else {
                              const previous = days[selectedIndex - 1];
                              if (previous) selectDay(previous.day);
                            }
                          }}
                        />
                      </View>
                      <View style={styles.grow}>
                        <Button
                          label="Next day"
                          compact
                          accessibilityLabel="Next day"
                          variant="tonal"
                          disabled={
                            diary.busy ||
                            (range === 'all'
                              ? day.day >= history!.rangeEnd!
                              : selectedIndex >= days.length - 1)
                          }
                          onPress={() => {
                            if (range === 'all')
                              exploreDay(shiftDate(day.day, 1));
                            else {
                              const next = days[selectedIndex + 1];
                              if (next) selectDay(next.day);
                            }
                          }}
                        />
                      </View>
                    </View>
                  </>
                )}
              </Card>
              <Card
                title="Day by Video App"
                scope={dayScope}
                info="Video encounters and recorded surface time for the selected day. Supported app editions may be combined here. These are not whole-app time or confirmed playback."
                padded={false}
              >
                {sources.length === 0 ? (
                  <View style={styles.padded}>
                    <Body muted>
                      No saved video encounters or surface time for this day.
                    </Body>
                  </View>
                ) : (
                  sources.map((source, index) => (
                    <View key={source.key}>
                      {index > 0 && <Divider />}
                      <Row
                        leading={
                          <AppIcon
                            uri={sourceIcon(icons, source.key)}
                            mark={reelsSources[source.key].mark}
                            color={reelsSources[source.key].color}
                          />
                        }
                        title={reelsSources[source.key].name}
                      />
                      <View style={styles.sourceValues}>
                        <MetricLine
                          label="Video encounters"
                          value={exactCount(source.videos)}
                        />
                        <MetricLine
                          label="Recorded surface time"
                          value={time(source.reelsMs)}
                        />
                      </View>
                    </View>
                  ))
                )}
              </Card>
              <Card
                title="Hourly Encounters"
                scope={dayScope}
                info={`Counts include recognized videos, photos and ads, grouped in ${diary.snapshot.zone}. They do not measure attention or completed viewing. Open hourly values for exact bins.`}
              >
                {peak === null ? (
                  <Body muted>No saved hourly encounters for this day.</Body>
                ) : (
                  <>
                    <BarChart
                      values={hours}
                      labels={[0, 6, 12, 18, 23].map(hourLabel)}
                      highlight={peak}
                      accessibilityLabel={`Recorded media encounters by hour. Busiest hour ${hourLabel(peak)}, ${day?.hours[peak]} encounters.`}
                    />
                    <Body muted>
                      Busiest at {hourLabel(peak)} with{' '}
                      {exactCount(day?.hours[peak] ?? '0')}{' '}
                      {day?.hours[peak] === '1' ? 'encounter' : 'encounters'}
                    </Body>
                  </>
                )}
                <Button
                  label={
                    showHours ? 'Hide hourly values' : 'Show hourly values'
                  }
                  variant="text"
                  onPress={() => setShowHours(!showHours)}
                />
                {showHours &&
                  day?.hours.map((count, hour) => (
                    <Row
                      key={hour}
                      title={`${hourLabel(hour)}–${hourLabel((hour + 1) % 24)}`}
                      value={exactCount(count)}
                    />
                  ))}
              </Card>
              <Card
                title="Day App Time & Opens"
                scope={dayScope}
                info={`${usageExplanation(diary.snapshot.usageStatus)} Whole-app time overlaps video-surface time; do not add them. Opens are observed entries and returns, not exact cold starts.`}
                padded={false}
              >
                <View style={styles.padded}>
                  <Stat value={time(detail.appMs)} label="Recorded app time" />
                  {diary.snapshot.usageStatus !== 'partial' && (
                    <Body muted>
                      {
                        {
                          disabled: 'Screen time off',
                          permission_needed: 'Usage access needed',
                          unavailable: 'App time unavailable',
                          dense_history: 'App time unavailable',
                          interrupted: 'App time interrupted',
                        }[diary.snapshot.usageStatus]
                      }
                    </Body>
                  )}
                </View>
                {visibleApps.map(app => (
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
                      value={time(app.appMs)}
                      detail={opens(app.appOpens)}
                    />
                  </View>
                ))}
                {apps.length === 0 && (
                  <View style={styles.padded}>
                    <Body muted>
                      No app-time observations available for this day.
                    </Body>
                  </View>
                )}
                {apps.length > 5 && (
                  <Button
                    label={
                      showAll
                        ? 'Show fewer apps'
                        : `Show all ${apps.length} apps`
                    }
                    variant="text"
                    onPress={() => setShowAll(!showAll)}
                  />
                )}
              </Card>
              <ViewingDetail
                days={day ? [day] : []}
                scope={day ? civilDate(day.day) : undefined}
                measurementEnabled={diary.snapshot.measurePlayback}
              />
              {Object.keys(day?.interventions ?? {}).some(key =>
                key.startsWith('break.'),
              ) && (
                <>
                  <Card
                    title="Mindful Breaks"
                    scope={dayScope}
                    info="Recorded reminder choices for the selected day. Reminders recorded counts appearances; chose to leave counts the recorded leave action. Adjust reminders in Protect."
                  >
                    <View style={styles.stats}>
                      <Stat
                        value={String(
                          Object.entries(day?.interventions ?? {})
                            .filter(([key]) => key.startsWith('break.'))
                            .reduce((sum, [, count]) => sum + count, 0),
                        )}
                        label="Reminders recorded"
                      />
                      <StatDivider />
                      <Stat
                        value={String(day?.interventions['break.left'] ?? 0)}
                        label="Chose to leave"
                      />
                    </View>
                  </Card>
                </>
              )}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create(theme => ({
  dayGroup: {
    borderWidth: OUTLINE_WIDTH,
    borderColor: theme.accent,
    backgroundColor: usesOutlinedSurfaces(theme)
      ? theme.surface
      : theme.accentSoft,
    ...insetOutline(theme),
    borderRadius: 28,
    padding: 8,
    gap: 12,
  },
  heroLine: { height: 1, backgroundColor: theme.onHero, opacity: 0.16 },
  rangeDates: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  dateField: {
    flex: 1,
    minWidth: 125,
    minHeight: 76,
    borderRadius: 16,
    backgroundColor: usesOutlinedSurfaces(theme)
      ? theme.control
      : theme.surfaceAlt,
    ...insetOutline(theme),
    padding: 12,
    gap: 8,
  },
  dateHeading: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  datePressed: { backgroundColor: theme.tint },
  dateFieldLabel: {
    color: theme.muted,
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  dateFieldValue: {
    color: theme.text,
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  sourceValues: { paddingHorizontal: 12, paddingBottom: 12 },
  sourceSummary: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
    gap: 2,
  },

  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  grow: { flex: 1, minWidth: 128 },
  eyebrow: {
    color: theme.heroMuted,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
  },
  heroNote: { color: theme.heroMuted, fontSize: 13, lineHeight: 19 },
  heroValue: {
    color: theme.onHero,
    fontSize: 52,
    lineHeight: 58,
    fontWeight: '700',
    letterSpacing: -1.8,
    fontVariant: ['tabular-nums'],
  },
  heroLabel: { color: theme.heroMuted, fontSize: 15, fontWeight: '600' },
  dates: { flexDirection: 'row', gap: 8, paddingVertical: 4 },
  dateChip: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 24,
    borderWidth: OUTLINE_WIDTH,
    borderColor: theme.border,
    backgroundColor: usesOutlinedSurfaces(theme)
      ? theme.control
      : theme.surface,
  },
  selectedDate: {
    backgroundColor: usesOutlinedSurfaces(theme)
      ? theme.control
      : theme.accentSoft,
    borderColor: theme.accent,
  },
  dateText: { color: theme.text, fontSize: 14, fontWeight: '600' },
  padded: { padding: 16, gap: 12 },
  share: { width: 90, gap: 6, alignItems: 'flex-end' },
  shareValue: {
    color: theme.text,
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
}));
