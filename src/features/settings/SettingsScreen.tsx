import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  BackHandler,
  Linking,
  Share,
  View,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { StyleSheet } from 'react-native-unistyles';
import {
  NativeReels,
  parseAutoScrollStatus,
  reelsSources,
  reelsSourceKeys,
} from '../../platform';
import NativeDiary from '../../platform/specs/NativeDiary';
import { AppIcon } from '../../ui/Charts';
import { ago } from '../../ui/format';
import {
  Body,
  Button,
  Card,
  Divider,
  Pill,
  Row,
  SectionTitle,
  ToggleRow,
} from '../../ui/Kit';
import { Screen } from '../../ui/Screen';
import { AppearanceEditor } from './AppearanceEditor';
import { SettingsGroup } from './SettingsGroup';
import { LicensesScreen } from './LicensesScreen';
import { settingsHelp } from './settingsHelp';
import { clearDiaryCache, clearHistoryCache } from '../diary';
import { sourceIcon, useAppIcons, useDiary } from '../diary';
import { useDeleteHistory } from './DeleteHistory';
import { accessibilityReconnectNeeded, useReels } from '../sources';
import { applyAppearance, useAppearance } from '../../ui/theme';
import { saveAppearance } from '../../platform/appearance';
import { LanguageScreen } from './LanguageScreen';
import { AboutCard } from './AboutCard';
import { useLanguage } from '../../localization/LanguageContext';
import { languageName, languages, messages } from '../../localization/catalog';

const REPO = 'https://github.com/yasirarfat-dev/AttentionStats';
const PRIVACY = `${REPO}/blob/main/policies/PRIVACY.md`;
const EMAIL = 'consciousbiobot@gmail.com';
const IDEAS =
  'https://vibedprojects.com/builders/yasir/projects/attentionstats';
const STORE = 'https://play.google.com/store/apps/details?id=attention.stats';

export function SettingsScreen({ onWelcome }: { onWelcome: () => void }) {
  const { language } = useLanguage();
  const copy = messages(language);
  const [editingLanguage, setEditingLanguage] = useState(false);
  const [licenses, setLicenses] = useState(false);
  const [colorDragging, setColorDragging] = useState(false);
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused || (!licenses && !editingLanguage)) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setLicenses(false);
      setEditingLanguage(false);
      return true;
    });
    return () => back.remove();
  }, [focused, licenses, editingLanguage]);
  const reels = useReels();
  const diary = useDiary(1);
  const snapshot = reels.snapshot;
  const icons = useAppIcons(
    reelsSourceKeys.map(key => reelsSources[key].packageName),
  );
  const [autoScroll, setAutoScroll] = useState(false);
  const [skipAds, setSkipAds] = useState(false);
  const appearance = useAppearance();
  const appearancePending = useRef<typeof appearance | null>(null);
  const appearanceQueued = useRef<typeof appearance | null>(null);
  // Template taps apply at once, so quick taps queue: the latest choice always wins.
  async function chooseAppearance(changes: Partial<typeof appearance>) {
    const next = {
      ...(appearanceQueued.current ?? appearancePending.current ?? appearance),
      ...changes,
    };
    if (appearancePending.current) {
      appearanceQueued.current = next;
      return;
    }
    appearancePending.current = next;
    try {
      while (appearancePending.current) {
        appearanceQueued.current = null;
        applyAppearance(await saveAppearance(appearancePending.current));
        appearancePending.current = appearanceQueued.current;
      }
    } catch {
      Alert.alert(
        'Could Not Save Appearance',
        'Your choice was not saved. Please try again.',
      );
    } finally {
      appearancePending.current = null;
      appearanceQueued.current = null;
    }
  }
  useEffect(() => {
    if (!focused) return;
    let active = true;
    const refresh = () => {
      NativeReels?.getAutoScrollSnapshot()
        .then(raw => {
          if (!active) return;
          const status = parseAutoScrollStatus(raw);
          setAutoScroll(status.enabled);
          setSkipAds(status.skipStandaloneAds);
        })
        .catch(() => {});
    };
    refresh();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [focused]);
  async function changeSkipAds(value: boolean) {
    try {
      const status = parseAutoScrollStatus(
        await NativeReels!.configureAutoScrollAds(value, 2),
      );
      setAutoScroll(status.enabled);
      setSkipAds(status.skipStandaloneAds);
    } catch {
      Alert.alert('Could Not Change Ad Skipping', 'Please try again.');
    }
  }
  const paused = !!snapshot?.sources.some(
    source => source.enabled && source.paused,
  );

  function deviceReport(): string {
    const device = snapshot?.device;
    const apps = snapshot?.sources
      .map(
        source =>
          `- ${source.app}: ${source.installed ? source.version : 'not installed'}${source.enabled ? '' : ' (off)'}`,
      )
      .join('\n');
    return [
      `Attention Stats ${device?.appVersion ?? ''}`,
      `Device: ${device?.manufacturer ?? ''} ${device?.model ?? ''}, Android ${device?.release ?? ''} (SDK ${device?.sdk ?? ''})`,
      `Accessibility: ${snapshot?.accessibilityEnabled ? 'on' : 'off'}${snapshot?.serviceConnected ? ', connected' : ''}`,
      'Apps:',
      apps ?? '',
    ].join('\n');
  }

  function reportProblem() {
    const body = encodeURIComponent(
      `**What happened?**\n\n\n**What did you expect?**\n\n\n**Which app and screen?** (e.g. Instagram → tapped a video in Home)\n\n\n` +
        '```\n' +
        deviceReport() +
        '\n```',
    );
    Alert.alert(
      'Report a Problem',
      'Your report includes your phone model, Android and app versions and which supported apps are installed or turned off, never your history or what you watched.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Email',
          onPress: () =>
            Linking.openURL(
              `mailto:${EMAIL}?subject=${encodeURIComponent('Attention Stats feedback')}&body=${body}`,
            ),
        },
        {
          text: 'GitHub issue',
          onPress: () =>
            Linking.openURL(
              `${REPO}/issues/new?title=${encodeURIComponent('Problem: ')}&body=${body}`,
            ),
        },
      ],
    );
  }

  /** Ideas go wherever people are comfortable: the app's listing, GitHub or email. */
  function suggestIdea() {
    Alert.alert(
      'Suggest an Idea',
      'What would make Attention Stats more useful for you?\n\nShare your idea on VibeCodedProjects (vibedprojects.com) platform. You can also open a GitHub issue or send an email.',
      [
        { text: 'Project page', onPress: () => Linking.openURL(IDEAS) },
        {
          text: 'GitHub',
          onPress: () =>
            Linking.openURL(
              `${REPO}/issues/new?title=${encodeURIComponent('Idea: ')}`,
            ),
        },
        {
          text: 'Email',
          onPress: () =>
            Linking.openURL(
              `mailto:${EMAIL}?subject=${encodeURIComponent('Attention Stats idea')}`,
            ),
        },
      ],
      { cancelable: true },
    );
  }

  const deleter = useDeleteHistory({
    onPause: () => reels.setPaused(true),
    onDelete: async () => {
      if (await reels.deleteAll()) {
        clearHistoryCache();
        clearDiaryCache();
      }
    },
    storageBytes: Number(snapshot?.storageBytes ?? 0),
  });

  if (editingLanguage)
    return <LanguageScreen onBack={() => setEditingLanguage(false)} />;
  if (licenses) return <LicensesScreen onBack={() => setLicenses(false)} />;
  return (
    <Screen title={copy.settings} scrollEnabled={!colorDragging}>
      {languages.length > 1 && (
        <Card padded={false}>
          <Row
            title={copy.language}
            value={languageName(language)}
            onPress={() => setEditingLanguage(true)}
          />
        </Card>
      )}
      <SettingsGroup title="Counting" entries={settingsHelp.counting}>
        {reelsSourceKeys.map((key, index) => {
          const source = snapshot?.sources.find(item => item.app === key);
          const detail = !source?.installed
            ? 'Not installed'
            : source.lastRecognizedMs
              ? `Last seen ${ago(Number(source.lastRecognizedMs))}`
              : source.enabled && source.consentCurrent
                ? 'Ready'
                : 'Off';
          return (
            <View key={key}>
              {index > 0 && <Divider />}
              <ToggleRow
                leading={
                  <AppIcon
                    uri={sourceIcon(icons, key)}
                    mark={reelsSources[key].mark}
                    color={reelsSources[key].color}
                    size={36}
                  />
                }
                title={reelsSources[key].observation}
                detail={detail}
                value={!!source?.enabled && !!source.consentCurrent}
                onChange={value => {
                  if (!value) return void reels.setSource(key, false);
                  Alert.alert(
                    `Count ${reelsSources[key].observation}?`,
                    `Attention Stats will use Android Accessibility to read ${reelsSources[key].name}'s screen layout and labels in memory while it is open, only to recognise short videos and tell them apart. Nothing you watch, type or message is saved or sent. Counts stay encrypted on this phone.`,
                    [
                      { text: 'Not now', style: 'cancel' },
                      {
                        text: 'I agree',
                        onPress: () => void reels.setSource(key, true),
                      },
                    ],
                  );
                }}
                disabled={!snapshot}
              />
            </View>
          );
        })}
        <Divider />
        <ToggleRow
          icon="pause"
          title="Pause All Counting"
          value={paused}
          onChange={value => reels.setPaused(value)}
          disabled={!snapshot}
        />
        <Divider />
        <ToggleRow
          icon="chart"
          title="Count Ads as Videos"
          value={!!diary.snapshot?.includeRecognizedAds}
          onChange={value => diary.configure('ads', value)}
          disabled={!diary.snapshot}
        />
        <Divider />
        <ToggleRow
          icon="image"
          title="Count Photo Encounters"
          value={diary.snapshot?.countPhotos ?? true}
          disabled={!diary.snapshot}
          onChange={value => diary.configure('photos', value)}
        />
        <Divider />
        <ToggleRow
          icon="timer"
          title="Measure Video Watches (Experimental)"
          value={diary.snapshot?.measurePlayback ?? false}
          detail="Time videos from the player, leaving out pauses."
          disabled={!diary.snapshot}
          onChange={value => {
            if (!value) {
              void diary.configure('playback', false);
              return;
            }
            Alert.alert(
              'Measure Video Watches?',
              'Attention Stats reads the progress bar or clock of supported short-video players to time playback on this device, so pauses and skipped parts are left out. Without it, or when an app shows no progress, watch time is how long each video stayed on screen.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Allow',
                  onPress: () => void diary.configure('playback', true),
                },
              ],
            );
          }}
        />
      </SettingsGroup>

      <SettingsGroup title="Permissions" entries={settingsHelp.permissions}>
        <Row
          icon="eye"
          title="Accessibility"
          detail={
            accessibilityReconnectNeeded(snapshot)
              ? 'Disconnected. Turn this service off, then on in Android Settings.'
              : undefined
          }
          trailing={
            snapshot && (
              <Pill
                label={
                  accessibilityReconnectNeeded(snapshot)
                    ? 'Disconnected'
                    : snapshot?.accessibilityEnabled
                      ? 'On'
                      : 'Off'
                }
                tone={
                  snapshot?.accessibilityEnabled && snapshot.serviceConnected
                    ? 'ok'
                    : 'warn'
                }
              />
            )
          }
          onPress={() => reels.openAccessibility()}
        />
        <Divider />
        <Row
          icon="clock"
          title="Usage Access"
          trailing={
            diary.snapshot && (
              <Pill
                label={
                  diary.snapshot?.usageEnabled && diary.snapshot.usageGranted
                    ? 'On'
                    : 'Off'
                }
                tone={
                  diary.snapshot?.usageEnabled && diary.snapshot.usageGranted
                    ? 'ok'
                    : 'off'
                }
              />
            )
          }
          onPress={async () => {
            if (!diary.snapshot?.usageEnabled)
              await diary.configure('usage', true);
            await NativeDiary?.openUsageSettings();
          }}
        />
        <Divider />
        <Row
          icon="battery"
          title="Battery"
          trailing={
            diary.snapshot && (
              <Pill
                label={
                  diary.snapshot.batteryOptimized ? 'Optimized' : 'Unrestricted'
                }
                tone={diary.snapshot.batteryOptimized ? 'off' : 'ok'}
              />
            )
          }
          onPress={() => NativeDiary?.openBatterySettings()}
        />
      </SettingsGroup>

      <SettingsGroup
        title="Display & Experience"
        entries={settingsHelp.measurement}
      >
        <ToggleRow
          icon="hud"
          title="Floating Counter"
          detail="Tap to expand. Drag to move, or drop it at the bottom to hide it until you next open an app."
          value={!!snapshot?.overlayEnabled}
          onChange={value => reels.setOverlay(value)}
          disabled={!snapshot}
        />
        {!!snapshot?.overlayEnabled && (
          <>
            <Divider />
            <ToggleRow
              icon="chart"
              title="Today’s Total Across All Apps"
              value={!!snapshot.counterAppearance.allAppsToday}
              onChange={value =>
                reels.setAppearance(
                  !!snapshot.counterAppearance.showIcons,
                  value,
                )
              }
            />
            <Divider />
            <ToggleRow
              icon="eye"
              title="Show Icons on the Counter"
              value={!!snapshot.counterAppearance.showIcons}
              onChange={value =>
                reels.setAppearance(
                  value,
                  !!snapshot.counterAppearance.allAppsToday,
                )
              }
            />
          </>
        )}
        <Divider />
        <Row
          icon="grid"
          title="Add a Home-Screen Widget"
          onPress={async () => {
            const ok = await NativeDiary?.pinWidget();
            if (!ok)
              Alert.alert(
                'Add It From Your Home Screen',
                'Long-press an empty spot on your home screen, choose Widgets, then find Attention Stats.',
              );
          }}
        />
        <Divider />
        <View style={styles.subgroup}>
          <View style={styles.subgroupTitle}>
            <SectionTitle compact>Auto-Scroll</SectionTitle>
          </View>
          <ToggleRow
            icon="scroll"
            title="Allow Auto-Scroll (Experimental)"
            value={autoScroll}
            detail="Start and stop scrolling from the floating counter."
            onChange={value => {
              const configure = async (skipAdsOnEnable = false) => {
                try {
                  const status = parseAutoScrollStatus(
                    await NativeReels!.configureAutoScroll(value, 2),
                  );
                  setAutoScroll(status.enabled);
                  setSkipAds(status.skipStandaloneAds);
                  if (skipAdsOnEnable) await changeSkipAds(true);
                } catch {
                  Alert.alert(
                    'Could Not Change Auto-Scroll',
                    'Please try again.',
                  );
                }
              };
              if (!value) {
                void configure();
                return;
              }
              Alert.alert(
                'Allow Auto-Scroll for This Session?',
                'Start on the floating counter to swipe past finished videos when the player exposes its progress. You can also allow swiping past recognized ad pages. Stopping from the counter keeps your choices for this service session.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Allow', onPress: () => void configure() },
                  {
                    text: 'Allow + Skip Ads',
                    onPress: () => void configure(true),
                  },
                ],
              );
            }}
          />
          <ToggleRow
            icon="noads"
            title="Skip Ads (Experimental)"
            value={skipAds}
            detail="Swipe past recognized ad pages during a running session."
            disabled={!autoScroll}
            onChange={value => {
              if (!value) {
                void changeSkipAds(false);
                return;
              }
              Alert.alert(
                'Skip Recognized Ads?',
                'During a started auto-scroll session, immediately swipe past ads recognized by their own Sponsored or Ad label in TikTok, Instagram Reels and YouTube Shorts, and standalone Facebook Reels ads. Paid partnerships are not skipped. No ad links are opened. Ads playing in front of another video and provider Skip Ad buttons are not included. This choice is temporary and starts off.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Allow', onPress: () => void changeSkipAds(true) },
                ],
              );
            }}
          />
          <Row
            icon="phone"
            title="Built-in Reels Auto-Scroll"
            onPress={() =>
              Alert.alert(
                'Facebook & Instagram',
                'Open a Reel and check its playback or options menu for Auto-scroll. Availability varies by app version and account. If the option is present, you can turn it on there.\n\nStop Attention Stats auto-scroll first to avoid two scrolling systems running together. Our Stop control only stops our own swipes; turn off built-in auto-scroll inside the source app.\n\nAttention Stats auto-scroll works independently and does not change either app’s built-in setting. Missing playback progress still waits.',
                [{ text: 'Got it' }],
              )
            }
          />
        </View>
      </SettingsGroup>

      <SettingsGroup title="Data & Privacy" entries={settingsHelp.privacy}>
        <Row
          icon="archive"
          title="Backup & Restore"
          onPress={async () => {
            if (!(await NativeDiary?.openBackup()))
              Alert.alert(
                'Backup Unavailable',
                'Could not open backup. Please try again.',
              );
          }}
        />
        <Divider />
        <Row
          icon="lock"
          title="Privacy Policy"
          onPress={() => Linking.openURL(PRIVACY)}
        />
        <Divider />
        <Row
          icon="trash"
          title="Erase History"
          detail="Permanent. Three confirmations."
          onPress={deleter.start}
        />
      </SettingsGroup>
      {deleter.dialog}
      <SettingsGroup
        title="Appearance"
        entries={settingsHelp.appearance}
        padded
      >
        <AppearanceEditor
          value={appearance}
          onSave={chooseAppearance}
          onDragChange={setColorDragging}
        />
      </SettingsGroup>

      <SettingsGroup title="Help & Feedback" entries={settingsHelp.help}>
        <Row icon="bug" title="Report a Problem" onPress={reportProblem} />
        <Divider />
        <Row icon="idea" title="Suggest an Idea" onPress={suggestIdea} />
        <Divider />
        <Row
          icon="share"
          title="Share Attention Stats"
          onPress={() =>
            Share.share({
              message: `I'm using Attention Stats to see how much I scroll. Free, private, open source: ${STORE}`,
            })
          }
        />
        <Divider />
        <Row
          icon="spark"
          title="Rate on Google Play"
          onPress={() => Linking.openURL(STORE)}
        />
        <Divider />
        <Row icon="info" title="Show the Welcome Tour" onPress={onWelcome} />
      </SettingsGroup>

      {reels.error ? <Body muted>{reels.error}</Body> : null}
      {snapshot && !snapshot.accessibilityEnabled && (
        <Button
          label="Turn on accessibility"
          onPress={() => reels.openAccessibility()}
        />
      )}
      <AboutCard
        version={snapshot?.device.appVersion}
        repository={REPO}
        onLicenses={() => setLicenses(true)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create(() => ({
  // Auto-scroll reads as a titled section of the same card rather than a card nested in a card.
  subgroup: { paddingTop: 4 },
  // Line the subheading up with the row icons above and below it.
  subgroupTitle: { paddingHorizontal: 12 },
}));
