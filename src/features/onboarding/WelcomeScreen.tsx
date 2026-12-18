import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  Image,
  Linking,
  Pressable,
  Text,
  View,
} from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { insetOutline, usesOutlinedSurfaces } from '../../ui/customPalette';
import { reelsSources, reelsSourceKeys } from '../../platform';
import NativeDiary from '../../platform/specs/NativeDiary';
import { Icon, type IconName } from '../../ui/Icon';
import { AppIcon } from '../../ui/Charts';
import { Body, Button, Card, Pill } from '../../ui/Kit';
import { useMotion } from '../../ui/Motion';
import { sourceIcon, useAppIcons, useDiary } from '../diary';
import { countingReady, useReels } from '../sources';

const SOURCE_URL = 'https://github.com/yasirarfat-dev/AttentionStats';

type Row = { icon: IconName; title: string; detail: string };

/**
 * Trust first, with facts anyone can check on their own phone or in the source code
 * (ADR-163). Never invented numbers, reviews or badges.
 */
const promises: Row[] = [
  {
    icon: 'cloudoff',
    title: 'No Internet Access',
    detail:
      'The app has no Internet permission, so your history can’t leave this phone. See for yourself in App info → Permissions.',
  },
  {
    icon: 'lock',
    title: 'Local and Encrypted',
    detail:
      'No account and no developer server. Android may include it in your device backup; turn that off in Settings → Backup & Restore.',
  },
  {
    icon: 'noads',
    title: 'No Ads, No Tracking',
    detail: 'No analytics, no data sales and nothing to pay for.',
  },
  {
    icon: 'code',
    title: 'Open Source',
    detail: 'Every line is public. Anyone can check what it does.',
  },
  {
    icon: 'shield',
    title: 'You Stay in Control',
    detail: 'Pause counting or delete everything whenever you like.',
  },
];

const features: Row[] = [
  {
    icon: 'play',
    title: 'Counts Your Short Videos',
    detail:
      'Reels, Shorts, TikToks and Spotlight, recognized as you scroll. Counts are estimates and vary with app layouts.',
  },
  {
    icon: 'clock',
    title: 'Shows Where Your Time Goes',
    detail: 'Time per app and in short videos, like a diary of your day.',
  },
  {
    icon: 'heart',
    title: 'Gentle Breaks',
    detail: 'A calm breathing pause after the number of videos you choose.',
  },
  {
    icon: 'block',
    title: 'Blocks, Only If You Want',
    detail: 'Turn off short videos per app, or set a daily limit.',
  },
];

/**
 * First run: earn trust first, show the value second, then a guided setup. Text stays at full
 * size; the page scrolls under a header and above pinned actions, so nothing is ever covered.
 */
/**
 * The welcome tour. [onClose] is given when the tour is replayed from Settings: the header then offers
 * Close, and Back on the first page closes the tour instead of leaving the app.
 */
export function WelcomeScreen({
  onDone,
  onClose,
}: {
  onDone: () => void;
  onClose?: () => void;
}) {
  const [step, setStep] = useState(0);
  const scrollRef = useRef<ScrollViewInstance>(null);
  useLayoutEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [step]);
  useEffect(() => {
    if (step === 0 && !onClose) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 0) onClose?.();
      else setStep(step - 1);
      return true;
    });
    return () => back.remove();
  }, [step, onClose]);
  const insets = useSafeAreaInsets();
  const { theme } = useUnistyles();
  const reels = useReels(2_000);
  const diary = useDiary(1);
  const icons = useAppIcons(
    reelsSourceKeys.map(key => reelsSources[key].packageName),
  );
  const allowed = !!reels.snapshot?.sources.some(
    source => source.enabled && source.consentCurrent,
  );
  const accessibility =
    !!reels.snapshot?.accessibilityEnabled &&
    !!reels.snapshot?.serviceConnected;
  const usage =
    !!diary.snapshot?.usageEnabled && !!diary.snapshot?.usageGranted;
  const ready = countingReady(reels.snapshot);

  async function finish() {
    await diary.configure('onboarding', true);
    onDone();
  }

  const rows = (entries: Row[], first: number) =>
    entries.map((entry, index) => (
      <Rise key={entry.title} order={first + index}>
        <View style={styles.row}>
          <View style={styles.rowIcon}>
            <Icon name={entry.icon} color={theme.accent} size={22} />
          </View>
          <View style={styles.flex}>
            <Text textBreakStrategy="balanced" style={styles.rowTitle}>
              {entry.title}
            </Text>
            <Text textBreakStrategy="balanced" style={styles.rowDetail}>
              {entry.detail}
            </Text>
          </View>
        </View>
      </Rise>
    ));
  const body = (text: string) => (
    <Text textBreakStrategy="balanced" style={styles.bodyText}>
      {text}
    </Text>
  );

  const actions =
    step === 0 ? (
      <>
        <Button label="Continue" onPress={() => setStep(1)} />
        <Button
          label="Read the source code"
          variant="text"
          icon="code"
          onPress={() => Linking.openURL(SOURCE_URL)}
        />
      </>
    ) : step === 1 ? (
      <Button label="Set it up" onPress={() => setStep(2)} />
    ) : (
      <Button
        label={ready ? 'Start' : 'Finish later'}
        variant={ready ? 'filled' : 'tonal'}
        onPress={finish}
      />
    );

  return (
    <View
      style={[
        styles.screen,
        { paddingLeft: insets.left, paddingRight: insets.right },
      ]}
    >
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.headerSide}>
          {step > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              hitSlop={12}
              onPress={() => setStep(step - 1)}
              style={({ pressed }) => [
                styles.back,
                pressed && styles.backPressed,
              ]}
            >
              <View style={styles.backChevron}>
                <Icon name="chevron" color={theme.accent} size={20} />
              </View>
              <Text style={styles.backText}>Back</Text>
            </Pressable>
          )}
        </View>
        <View
          accessible
          accessibilityRole="text"
          style={styles.dots}
          accessibilityLabel={`Step ${step + 1} of 3`}
        >
          {[0, 1, 2].map(index => (
            <View
              key={index}
              style={[styles.dot, index === step && styles.dotOn]}
            />
          ))}
        </View>
        <View style={[styles.headerSide, styles.headerEnd]}>
          {onClose && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close the welcome tour"
              hitSlop={12}
              onPress={onClose}
              style={({ pressed }) => [
                styles.back,
                styles.close,
                pressed && styles.backPressed,
              ]}
            >
              <Text style={styles.backText}>Close</Text>
            </Pressable>
          )}
        </View>
      </View>

      <Animated.ScrollView
        key={step}
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={styles.page}
        showsVerticalScrollIndicator={false}
      >
        {step === 0 && (
          <>
            <View style={styles.hero}>
              <Rise order={0}>
                <Glow size={210}>
                  <Image
                    source={require('../../assets/app-icon.png')}
                    style={styles.logo}
                    accessibilityIgnoresInvertColors
                    accessibilityLabel="Attention Stats"
                  />
                </Glow>
              </Rise>
              <Rise order={1}>
                <View style={styles.eyebrow}>
                  <Icon name="shield" color={theme.accent} size={14} />
                  <Text style={styles.eyebrowText}>Private by design</Text>
                </View>
              </Rise>
              <Rise order={2}>
                <Text
                  textBreakStrategy="balanced"
                  accessibilityRole="header"
                  style={styles.headline}
                >
                  Your Attention,{'\n'}in Your Hands.
                </Text>
              </Rise>
              <Rise order={3}>
                <Text textBreakStrategy="balanced" style={styles.lede}>
                  A private, open-source companion that helps you see and shape
                  how you scroll.
                </Text>
              </Rise>
            </View>
            <View style={styles.list}>{rows(promises, 4)}</View>
          </>
        )}

        {step === 1 && (
          <>
            <View style={styles.hero}>
              <Rise order={0}>
                <Glow size={130}>
                  <View
                    style={styles.appStrip}
                    accessible
                    accessibilityLabel={`Works with ${reelsSourceKeys
                      .map(key => reelsSources[key].name)
                      .join(', ')}`}
                  >
                    {reelsSourceKeys.map(key => {
                      // The phone's own icon when installed, otherwise the supplied brand tile.
                      return (
                        <View key={key} style={styles.appCell}>
                          <AppIcon
                            uri={sourceIcon(icons, key)}
                            mark={reelsSources[key].mark}
                            color={reelsSources[key].color}
                            size={48}
                          />
                          <Text
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.8}
                            style={styles.appName}
                          >
                            {reelsSources[key].name}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </Glow>
              </Rise>
              <Rise order={1}>
                <Text
                  textBreakStrategy="balanced"
                  accessibilityRole="header"
                  style={styles.headline}
                >
                  See Clearly,{'\n'}Without Judgement.
                </Text>
              </Rise>
              <Rise order={2}>
                <Text textBreakStrategy="balanced" style={styles.lede}>
                  Understand how you scroll, then shape it your way.
                </Text>
              </Rise>
            </View>
            <View style={styles.list}>{rows(features, 3)}</View>
            <Rise order={7}>
              <Card
                title="A Little Help, When You Need It"
                info="Card information stays collapsed by default. Tap the same information button again to hide it; opening explanations does not change your choices."
              >
                <Body muted>
                  Tap (i) at the top of a card to understand its stats or
                  controls.
                </Body>
              </Card>
            </Rise>
          </>
        )}

        {step === 2 && (
          <>
            <Rise order={0}>
              <Text
                textBreakStrategy="balanced"
                accessibilityRole="header"
                style={[styles.headline, styles.start]}
              >
                Two Quick Steps
              </Text>
              <Text
                textBreakStrategy="balanced"
                style={[styles.lede, styles.start]}
              >
                About a minute. You can undo each one in Settings.
              </Text>
            </Rise>
            <Rise order={1}>
              <View style={[styles.panel, styles.panelSoft]}>
                <Text textBreakStrategy="balanced" style={styles.rowTitle}>
                  How Counting Works
                </Text>
                {body(
                  'Attention Stats uses Android’s Accessibility service to notice when a short-video player or a feed video is on screen in Instagram, Facebook, YouTube, TikTok or Snapchat. It looks at the screen’s layout and labels in memory, only to tell one video from the next.',
                )}
                {body(
                  'It never records, saves or sends what you watch, type or message. Counts are stored encrypted on this phone and are eligible for Android backup. It only presses Back, swipes, or pauses a video with one tap or one media pause for you when you turn on blocking, auto-scroll or mindful breaks.',
                )}
                <View style={styles.facts}>
                  {[
                    { icon: 'cloudoff' as const, label: 'No Internet' },
                    { icon: 'phone' as const, label: 'Local only' },
                    { icon: 'pause' as const, label: 'Off any time' },
                  ].map(fact => (
                    <View key={fact.label} style={styles.fact}>
                      <Icon name={fact.icon} color={theme.accent} size={18} />
                      <Text style={styles.factText}>{fact.label}</Text>
                    </View>
                  ))}
                </View>
              </View>
            </Rise>

            <Rise order={2}>
              <SetupStep
                number={1}
                done={allowed}
                current={!allowed}
                title="Allow Counting"
                detail="Agree to the explanation above for all five apps. You can turn apps off later."
                action={
                  allowed
                    ? undefined
                    : {
                        label: 'I agree, allow counting',
                        run: () => reels.enableAll(true),
                      }
                }
              />
            </Rise>
            <Rise order={3}>
              <SetupStep
                number={2}
                done={accessibility}
                current={allowed && !accessibility}
                title="Turn on Accessibility"
                detail="On the next screen: Installed apps (or Downloaded apps) → Attention Stats → turn it on → Allow. Then come back here."
                action={
                  accessibility
                    ? undefined
                    : {
                        label: 'Open accessibility settings',
                        run: () => reels.openAccessibility(),
                      }
                }
              >
                {!accessibility && (
                  <View style={styles.notice}>
                    <Icon name="info" color={theme.accent} size={18} />
                    <View style={styles.flex}>
                      <Text style={styles.noticeTitle}>
                        Android will show a strong warning
                      </Text>
                      <Text
                        textBreakStrategy="balanced"
                        style={styles.noticeText}
                      >
                        It shows the same warning for every accessibility app:
                        that the app can view and control your screen. Attention
                        Stats uses this only as explained above, and it has no
                        Internet permission to send anything.
                      </Text>
                      <Text
                        textBreakStrategy="balanced"
                        style={styles.noticeText}
                      >
                        Switch greyed out? Android asks this for apps installed
                        outside a store: open App info → ⋮ → Allow restricted
                        settings, then try again.
                      </Text>
                    </View>
                  </View>
                )}
              </SetupStep>
            </Rise>
            <Rise order={4}>
              <SetupStep
                number={3}
                done={usage}
                current={allowed && accessibility && !usage}
                optional
                title="See Screen Time per App"
                detail="Optional. Shows how long you spend in each app every day."
                action={
                  usage
                    ? undefined
                    : {
                        label: 'Allow usage access',
                        run: async () => {
                          if (!diary.snapshot?.usageEnabled)
                            await diary.configure('usage', true);
                          await NativeDiary?.openUsageSettings();
                        },
                      }
                }
              />
            </Rise>
            <Text style={styles.footnote}>
              You can change any of this in Settings.
            </Text>
          </>
        )}
      </Animated.ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Fade color={theme.canvas} />
        {actions}
      </View>
    </View>
  );
}

/** Content settles in from just below, one item after another, when a page opens. */
function Rise({ order, children }: { order: number; children: ReactNode }) {
  const motion = useMotion();
  const [progress] = useState(() => new Animated.Value(motion ? 0 : 1));
  useEffect(() => {
    if (!motion) {
      progress.setValue(1);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 520,
      delay: 60 + Math.min(order, 9) * 55,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
      isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [motion, order, progress]);
  return (
    <Animated.View
      style={{
        opacity: progress,
        transform: [
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [14, 0],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

/** A soft light in the theme colour that blooms behind the page's picture. */
function Glow({ size, children }: { size: number; children: ReactNode }) {
  const { theme } = useUnistyles();
  const motion = useMotion();
  // One slow bloom when the page opens, then still: an endless pulse would keep the screen
  // busy for screen readers and cost battery for no information.
  const [pulse] = useState(() => new Animated.Value(motion ? 0 : 1));
  useEffect(() => {
    if (!motion) {
      pulse.setValue(1);
      return;
    }
    const bloom = Animated.timing(pulse, {
      toValue: 1,
      duration: 1400,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
      isInteraction: false,
    });
    bloom.start();
    return () => bloom.stop();
  }, [motion, pulse]);
  return (
    <View style={[styles.glow, { height: size }]}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.glowLight,
          {
            width: size * 1.5,
            height: size,
            opacity: pulse.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 1],
            }),
            transform: [
              {
                scale: pulse.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.8, 1],
                }),
              },
            ],
          },
        ]}
      >
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <Defs>
            <RadialGradient
              id="welcome-glow"
              cx="50"
              cy="50"
              r="50"
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset="0" stopColor={theme.accent} stopOpacity={0.34} />
              <Stop offset="0.45" stopColor={theme.accent} stopOpacity={0.12} />
              <Stop offset="1" stopColor={theme.accent} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx="50" cy="50" r="50" fill="url(#welcome-glow)" />
        </Svg>
      </Animated.View>
      {children}
    </View>
  );
}

/** Content scrolling towards the actions fades out instead of being cut off. */
function Fade({ color }: { color: string }) {
  return (
    <View pointerEvents="none" style={styles.fade}>
      <Svg
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        viewBox="0 0 1 1"
      >
        <Defs>
          <LinearGradient id="welcome-fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity={0} />
            <Stop offset="1" stopColor={color} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="1" height="1" fill="url(#welcome-fade)" />
      </Svg>
    </View>
  );
}

function SetupStep({
  number,
  done,
  current,
  title,
  detail,
  action,
  optional = false,
  children,
}: {
  number: number;
  done: boolean;
  /** The next step to do: it shows its explanation; later steps wait their turn. */
  current: boolean;
  title: string;
  detail: string;
  action?: { label: string; run: () => unknown };
  optional?: boolean;
  children?: ReactNode;
}) {
  const { theme } = useUnistyles();
  const motion = useMotion();
  const [tick] = useState(() => new Animated.Value(done ? 1 : 0));
  useEffect(() => {
    if (!done) {
      tick.setValue(0);
      return;
    }
    if (!motion) {
      tick.setValue(1);
      return;
    }
    const spring = Animated.spring(tick, {
      toValue: 1,
      friction: 5,
      tension: 140,
      useNativeDriver: true,
    });
    spring.start();
    return () => spring.stop();
  }, [done, motion, tick]);
  return (
    <View style={[styles.panel, current && styles.panelCurrent]}>
      <View style={styles.stepHead}>
        <View style={[styles.stepNumber, done && styles.stepDone]}>
          {done ? (
            <Animated.View style={{ transform: [{ scale: tick }] }}>
              <Icon name="check" color={theme.onAccent} size={18} />
            </Animated.View>
          ) : (
            <Text style={styles.stepNumberText}>{number}</Text>
          )}
        </View>
        <Text
          textBreakStrategy="balanced"
          style={[styles.rowTitle, styles.flex]}
        >
          {title}
        </Text>
        {done ? (
          <Pill label="Done" />
        ) : optional ? (
          <Pill label="Optional" tone="off" />
        ) : null}
      </View>
      {!done && current && (
        <Text textBreakStrategy="balanced" style={styles.bodyText}>
          {detail}
        </Text>
      )}
      {!done && current && children}
      {action && (
        <Button
          label={action.label}
          variant={current ? 'filled' : 'tonal'}
          onPress={() => void action.run()}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create(theme => ({
  screen: { flex: 1, backgroundColor: theme.canvas },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  headerSide: {
    flex: 1,
    minHeight: 44,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingRight: 8,
  },
  backPressed: { opacity: 0.5 },
  headerEnd: { alignItems: 'flex-end' },
  close: { paddingRight: 0, paddingLeft: 8 },
  backChevron: { transform: [{ rotate: '180deg' }] },
  backText: { color: theme.accent, fontSize: 17, fontWeight: '500' },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: theme.track },
  dotOn: { width: 22, backgroundColor: theme.accentFill },
  page: {
    flexGrow: 1,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 560,
    paddingHorizontal: 24,
    paddingTop: 4,
    paddingBottom: 28,
    gap: 22,
  },
  hero: { alignItems: 'center', gap: 12 },
  glow: {
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'stretch',
  },
  glowLight: { position: 'absolute' },
  logo: { width: 92, height: 92, borderRadius: 24 },
  appStrip: { flexDirection: 'row', gap: 6 },
  appCell: { width: 62, alignItems: 'center', gap: 8 },
  appName: {
    color: theme.muted,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    alignSelf: 'stretch',
  },
  eyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: usesOutlinedSurfaces(theme)
      ? theme.surface
      : theme.accentSoft,
    ...insetOutline(theme),
  },
  eyebrowText: { color: theme.accent, fontSize: 13, fontWeight: '700' },
  headline: {
    color: theme.text,
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.6,
    alignSelf: 'stretch',
  },
  start: { textAlign: 'left' },
  lede: {
    color: theme.muted,
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',
    alignSelf: 'stretch',
    marginTop: 6,
  },
  list: { gap: 20 },
  row: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  rowIcon: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: usesOutlinedSurfaces(theme)
      ? theme.surface
      : theme.accentSoft,
    ...insetOutline(theme),
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    color: theme.text,
    fontSize: 17,
    lineHeight: 23,
    fontWeight: '700',
  },
  rowDetail: {
    color: theme.muted,
    fontSize: 15,
    lineHeight: 21,
    marginTop: 2,
  },
  bodyText: { color: theme.muted, fontSize: 15, lineHeight: 22 },
  panel: {
    backgroundColor: theme.surface,
    borderRadius: theme.corners,
    borderWidth: 1,
    borderColor: theme.border,
    padding: theme.spacing,
    gap: 14,
  },
  panelSoft: {
    backgroundColor: theme.surfaceAlt,
    borderColor: theme.surfaceAlt,
    ...insetOutline(theme),
  },
  panelCurrent: { borderColor: theme.accent },
  facts: { flexDirection: 'row', gap: 6 },
  fact: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 4,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: theme.surface,
    ...insetOutline(theme),
  },
  factText: {
    color: theme.text,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  notice: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderRadius: Math.max(12, theme.corners - 6),
    backgroundColor: usesOutlinedSurfaces(theme)
      ? theme.surface
      : theme.accentSoft,
    ...insetOutline(theme),
  },
  noticeTitle: {
    color: theme.text,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
  },
  noticeText: {
    color: theme.muted,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 4,
  },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepNumber: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: theme.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDone: {
    backgroundColor: theme.accentFill,
    borderColor: theme.accentFill,
  },
  stepNumberText: { color: theme.accent, fontWeight: '800', fontSize: 15 },
  footnote: {
    color: theme.muted,
    fontSize: 13,
    textAlign: 'center',
  },
  footer: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 560,
    paddingHorizontal: 24,
    paddingTop: 10,
    gap: 4,
    backgroundColor: theme.canvas,
  },
  fade: { position: 'absolute', left: 0, right: 0, top: -28, height: 28 },
}));
