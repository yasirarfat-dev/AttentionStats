import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Text, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import {
  reelsSources,
  reelsSourceKeys,
  type ReelsSourceKey,
} from '../../platform';
import { AppIcon } from '../../ui/Charts';
import {
  Body,
  Button,
  Card,
  Divider,
  Segmented,
  Stepper,
  ToggleRow,
} from '../../ui/Kit';
import { Screen } from '../../ui/Screen';
import { sourceIcon, useAppIcons, useDiary } from '../diary';
import { useReels } from '../sources';

type BlockMode = 'off' | 'limit' | 'always';
/** Native contract: count 1000 means "always block"; 1..999 is a daily limit. */
const ALWAYS = 1000;
const SUGGESTED_VIDEOS = 30;
const SUGGESTED_MINUTES = 15;

export type ProtectionTool =
  'Breaks' | 'Blocks' | 'Counter' | 'Budget' | 'EntryPause';
const titles: Record<ProtectionTool, string> = {
  Breaks: 'Mindful Breaks',
  Blocks: 'Short-Video Blocks',
  Counter: 'Live Counter',
  Budget: 'Daily Video Budget',
  EntryPause: 'Pause Before Opening',
};

export function ProtectionToolScreen({
  tool,
  onBack,
  onSchedules,
  suggestedBreak = false,
}: {
  tool: ProtectionTool;
  onBack: () => void;
  onSchedules: (packageName?: string) => void;
  suggestedBreak?: boolean;
}) {
  const diary = useDiary(1);
  const reels = useReels();
  const snapshot = diary.snapshot;
  const icons = useAppIcons(
    reelsSourceKeys.map(key => reelsSources[key].packageName),
  );
  const [count, setCount] = useState(30);
  const [minutes, setMinutes] = useState(15);
  const [seconds, setSeconds] = useState(3);
  const [breakReview, setBreakReview] = useState<string>();
  const [breakApplied, setBreakApplied] = useState(false);
  const [limits, setLimits] = useState<Partial<Record<ReelsSourceKey, number>>>(
    {},
  );
  useEffect(() => {
    if (!snapshot) return;
    setCount(snapshot.reminderCount);
    setMinutes(snapshot.reminderMinutes);
    setSeconds(snapshot.breakSeconds);
  }, [snapshot?.revision]); // eslint-disable-line react-hooks/exhaustive-deps

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSave = useRef<(() => unknown) | null>(null);
  const flushSave = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const save = pendingSave.current;
    pendingSave.current = null;
    if (save) void save();
  }, []);
  // Moving to another tool must not discard the last stepper tap.
  useFocusEffect(useCallback(() => flushSave, [flushSave]));
  /** Steppers save once the person stops tapping, or when leaving the screen. */
  const later = (save: () => unknown) => {
    if (timer.current) clearTimeout(timer.current);
    pendingSave.current = save;
    timer.current = setTimeout(flushSave, 700);
  };
  const saveReminder = (
    enabled: boolean,
    nextCount = count,
    nextMinutes = minutes,
  ) => diary.configure('reminder', enabled, nextCount, nextMinutes);
  const blocker = (app: ReelsSourceKey) =>
    snapshot?.blockers.find(item => item.app === app);
  const modeOf = (app: ReelsSourceKey): BlockMode => {
    const rule = blocker(app);
    if (!rule?.enabled) return 'off';
    return rule.dailyLimit > 0 ? 'limit' : 'always';
  };
  const setBlock = (
    app: ReelsSourceKey,
    mode: BlockMode,
    limit = blocker(app)?.dailyLimit || 30,
  ) =>
    diary.configure(
      `block.${app}`,
      mode !== 'off',
      mode === 'always' ? ALWAYS : limit,
    );
  const installed = new Set(
    reels.snapshot?.sources.filter(s => s.installed).map(s => s.app),
  );

  return (
    <Screen
      title={titles[tool]}
      back={{
        label: tool === 'Counter' ? 'Back to Settings' : 'Back to Protect',
        onPress: onBack,
      }}
    >
      {tool === 'Breaks' && (
        <>
          {suggestedBreak && (
            <Card title="Suggestion From Weekly Reflection">
              {breakApplied ? (
                <Body>Mindful breaks are on at 30 videos or 15 minutes.</Body>
              ) : snapshot?.reminderEnabled ? (
                <Body>
                  Mindful breaks are already on at your chosen settings.
                </Body>
              ) : (
                <>
                  <Body>
                    Try a mindful break after {SUGGESTED_VIDEOS} videos or{' '}
                    {SUGGESTED_MINUTES} minutes in a session.
                  </Body>
                  {breakReview ? (
                    <>
                      <Body>
                        Apply turns mindful breaks on with these thresholds.
                        Protection Lock approval applies if enabled.
                      </Body>
                      {diary.error && <Body>{diary.error}</Body>}
                      <Button
                        label="Apply suggested break"
                        disabled={
                          diary.busy || snapshot?.revision !== breakReview
                        }
                        onPress={async () => {
                          if (
                            await diary.configure(
                              'reminder',
                              true,
                              SUGGESTED_VIDEOS,
                              SUGGESTED_MINUTES,
                              breakReview,
                            )
                          ) {
                            setBreakReview(undefined);
                            setBreakApplied(true);
                          }
                        }}
                      />
                      <Button
                        label="Close review"
                        variant="tonal"
                        disabled={diary.busy}
                        onPress={() => setBreakReview(undefined)}
                      />
                    </>
                  ) : (
                    <Button
                      label="Review suggested break"
                      variant="tonal"
                      disabled={!snapshot || diary.busy}
                      onPress={() => setBreakReview(snapshot?.revision)}
                    />
                  )}
                </>
              )}
            </Card>
          )}
          <Card
            title="When to Offer a Break"
            info="A gentle pause after the video count or minutes you choose; you can always keep watching. A run resets on lock or after five minutes away. After a break, the next run begins. If playback cannot be safely paused, a compact reminder keeps player controls available and skips the wait."
          >
            <ToggleRow
              icon="heart"
              title="Offer a Break"
              value={!!snapshot?.reminderEnabled}
              onChange={value => {
                if (timer.current) clearTimeout(timer.current);
                pendingSave.current = null;
                void saveReminder(value);
              }}
              disabled={!snapshot}
            />
            {snapshot?.reminderEnabled && (
              <View style={styles.controls}>
                <Text textBreakStrategy="balanced" style={styles.label}>
                  After this many videos
                </Text>
                <Stepper
                  label="Videos before a break"
                  value={count}
                  min={5}
                  max={300}
                  step={5}
                  suffix="videos"
                  onChange={value => {
                    setCount(value);
                    later(() => saveReminder(true, value, minutes));
                  }}
                />
                <Text textBreakStrategy="balanced" style={styles.label}>
                  Or after this much watching
                </Text>
                <Stepper
                  label="Minutes before a break"
                  value={minutes}
                  min={5}
                  max={120}
                  step={5}
                  suffix="minutes"
                  onChange={value => {
                    setMinutes(value);
                    later(() => saveReminder(true, count, value));
                  }}
                />
                <Text textBreakStrategy="balanced" style={styles.label}>
                  Pause before “Keep watching” unlocks
                </Text>
                <Stepper
                  label="Pause length"
                  value={seconds}
                  min={0}
                  max={30}
                  step={1}
                  suffix="seconds"
                  onChange={value => {
                    setSeconds(value);
                    later(() => diary.configure('break', true, value));
                  }}
                />
              </View>
            )}
          </Card>
        </>
      )}
      {tool === 'Blocks' && (
        <>
          <Card
            title="Rule for Each App"
            info="Daily limits count videos. Blocking leaves the player; other app screens stay available. A 5 to 15 minute allowance remains available. Saved time slots apply separately, targeting whole apps or short videos independently of Off / Limit / Always."
          >
            {reelsSourceKeys
              .filter(key => installed.has(key) || modeOf(key) !== 'off')
              .map((key, index) => {
                const mode = modeOf(key);
                return (
                  <View key={key} style={styles.block}>
                    {index > 0 && <Divider />}
                    <View style={styles.blockHead}>
                      <AppIcon
                        uri={sourceIcon(icons, key)}
                        mark={reelsSources[key].mark}
                        color={reelsSources[key].color}
                        size={36}
                      />
                      <Text textBreakStrategy="balanced" style={styles.appName}>
                        {reelsSources[key].observation}
                      </Text>
                    </View>
                    <Segmented
                      singleLine
                      label={`${reelsSources[key].observation} block`}
                      value={mode}
                      onChange={next =>
                        next === 'slot'
                          ? onSchedules(reelsSources[key].packageName)
                          : setBlock(key, next)
                      }
                      options={[
                        { value: 'off', label: 'Off' },
                        {
                          value: 'limit',
                          label: 'Limit',
                          icon: 'sun',
                          accessibilityLabel: 'Daily limit',
                        },
                        { value: 'always', label: 'Always' },
                        {
                          value: 'slot',
                          label: 'Slot',
                          icon: 'clock',
                          accessibilityLabel: 'Time slots',
                        },
                      ]}
                    />
                    {mode === 'limit' && (
                      <Stepper
                        label={`${reelsSources[key].name} daily limit`}
                        value={limits[key] ?? (blocker(key)?.dailyLimit || 30)}
                        min={5}
                        max={500}
                        step={5}
                        suffix="videos a day"
                        onChange={value => {
                          setLimits({ ...limits, [key]: value });
                          later(() => setBlock(key, 'limit', value));
                        }}
                      />
                    )}
                  </View>
                );
              })}
          </Card>
        </>
      )}
      {tool === 'Counter' && (
        <>
          <Card
            title="Counter Display"
            info="The floating counter shows recognized encounters for this unlock session and today. Tap to expand, move or pause it. Drag it to the bottom to hide it until you next open a supported app. Today’s total across all apps combines supported sources; Off shows only the current app. Hiding the counter affects display; separate source and counting choices remain authoritative."
          >
            <ToggleRow
              icon="hud"
              title="Show the Floating Counter"
              value={!!reels.snapshot?.overlayEnabled}
              onChange={value => reels.setOverlay(value)}
              disabled={!reels.snapshot}
            />
            <Body muted>
              For quick access, edit your phone’s Quick Settings panel and add
              Live counter. The tile changes this display setting only; enabled
              sources and Accessibility are still required to show the counter.
            </Body>
            <ToggleRow
              icon="chart"
              title="Today’s Total Across All Apps"
              value={!!reels.snapshot?.counterAppearance.allAppsToday}
              onChange={value =>
                reels.setAppearance(
                  !!reels.snapshot?.counterAppearance.showIcons,
                  value,
                )
              }
              disabled={!reels.snapshot}
            />
            <ToggleRow
              icon="image"
              title="Show Icons on the Counter"
              value={!!reels.snapshot?.counterAppearance.showIcons}
              onChange={value =>
                reels.setAppearance(
                  value,
                  !!reels.snapshot?.counterAppearance.allAppsToday,
                )
              }
              disabled={!reels.snapshot}
            />
          </Card>
        </>
      )}
      {reels.error ? <Body muted>{reels.error}</Body> : null}
      {diary.error ? <Body muted>{diary.error}</Body> : null}
    </Screen>
  );
}

const styles = StyleSheet.create(theme => ({
  controls: { gap: 10, paddingHorizontal: 12 },
  label: { color: theme.muted, fontSize: 13, fontWeight: '600', marginTop: 4 },
  block: { gap: 10 },
  blockHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 6,
  },
  appName: { color: theme.text, fontSize: 16, fontWeight: '700' },
}));
