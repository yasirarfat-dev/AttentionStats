import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Easing,
  I18nManager,
  Pressable,
  StyleSheet as NativeStyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import {
  insetOutline,
  OUTLINE_WIDTH,
  usesOutlinedSurfaces,
} from './customPalette';
import { Icon, type IconName } from './Icon';
import { useMotion } from './Motion';

/** A grouped surface. `tone` changes the surface for emphasis without adding visual noise. */
export function Card({
  children,
  tone = 'plain',
  padded = true,
  title,
  info,
  infoAccessibilityLabel,
  scope,
  leading,
}: {
  children: ReactNode;
  tone?: 'plain' | 'soft' | 'hero' | 'warn';
  padded?: boolean;
  title?: string;
  info?: ReactNode;
  infoAccessibilityLabel?: string;
  scope?: string;
  leading?: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <View
      style={[
        styles.card,
        !padded && styles.unpadded,
        tone === 'soft' && styles.soft,
        tone === 'hero' && styles.hero,
        tone === 'warn' && styles.warn,
        tone !== 'plain' && styles.outlinedTone,
      ]}
    >
      {title && (
        <View style={[styles.cardHeading, !padded && styles.cardHeadingInset]}>
          {leading}
          <Text
            textBreakStrategy="balanced"
            accessibilityRole="header"
            style={[styles.cardTitle, tone === 'hero' && styles.inverseText]}
          >
            {title}
          </Text>
          {info && (
            <InfoButton
              label={title}
              accessibilityLabel={infoAccessibilityLabel}
              expanded={expanded}
              inverse={tone === 'hero'}
              onPress={() => setExpanded(!expanded)}
            />
          )}
        </View>
      )}
      {scope && (
        <View style={!padded && styles.cardTextInset}>
          <Text
            textBreakStrategy="balanced"
            style={[styles.caption, tone === 'hero' && styles.inverseText]}
          >
            {scope}
          </Text>
        </View>
      )}
      {info && expanded && (
        <View style={[styles.cardInfo, !padded && styles.cardTextInset]}>
          {typeof info === 'string' ? (
            <Text
              textBreakStrategy="balanced"
              style={[
                styles.body,
                styles.muted,
                tone === 'hero' && styles.inverseText,
              ]}
            >
              {info}
            </Text>
          ) : (
            info
          )}
        </View>
      )}
      {children}
    </View>
  );
}

export function SectionTitle({
  children,
  action,
  compact = false,
}: {
  children: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <View
      style={[
        styles.sectionRow,
        // Let the 48dp target use the adjacent 8dp gaps without adding a tall heading row.
        compact && {
          marginTop: action ? -8 : 0,
          marginBottom: action ? -8 : 0,
          minHeight: action ? 48 : undefined,
          paddingHorizontal: 0,
        },
      ]}
    >
      <Text
        textBreakStrategy="balanced"
        accessibilityRole="header"
        style={styles.section}
      >
        {children}
      </Text>
      {action}
    </View>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return (
    <Text
      textBreakStrategy="balanced"
      accessibilityRole="header"
      style={styles.title}
    >
      {children}
    </Text>
  );
}

export function Body({
  children,
  muted = false,
  center = false,
}: {
  children: ReactNode;
  muted?: boolean;
  center?: boolean;
}) {
  return (
    <Text
      textBreakStrategy="balanced"
      style={[styles.body, muted && styles.muted, center && styles.center]}
    >
      {children}
    </Text>
  );
}

export function Caption({ children }: { children: ReactNode }) {
  return (
    <Text textBreakStrategy="balanced" style={styles.caption}>
      {children}
    </Text>
  );
}

/** Optional explanations stay discoverable without occupying the default view. */
export function InfoButton({
  label,
  accessibilityLabel,
  expanded,
  onPress,
  inverse = false,
}: {
  label: string;
  accessibilityLabel?: string;
  expanded: boolean;
  onPress: () => void;
  inverse?: boolean;
}) {
  const { theme } = useUnistyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? `About ${label}`}
      accessibilityState={{ expanded }}
      onPress={onPress}
      hitSlop={6}
      style={styles.infoButton}
    >
      <Icon
        name="info"
        size={22}
        color={inverse ? theme.onHero : theme.accent}
      />
    </Pressable>
  );
}

export function Explanation({
  title,
  children,
  compact = false,
}: {
  title: string;
  children: ReactNode;
  compact?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <SectionTitle
        compact={compact}
        action={
          <InfoButton
            label={title}
            expanded={expanded}
            onPress={() => setExpanded(!expanded)}
          />
        }
      >
        {title}
      </SectionTitle>
      {expanded && <Body muted>{children}</Body>}
    </>
  );
}

/** List row: optional leading visual, title/detail, trailing value or control. */
export function Row({
  leading,
  icon,
  title,
  detail,
  value,
  trailing,
  onPress,
  accessibilityLabel,
  expanded,
  checked,
  disabled = false,
}: {
  leading?: ReactNode;
  icon?: IconName;
  title: string;
  detail?: string;
  value?: string;
  trailing?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  /** Disclosure rows: the chevron points down when closed and up when open. */
  expanded?: boolean;
  checked?: boolean;
  disabled?: boolean;
}) {
  const { theme } = useUnistyles();
  const content = (
    <>
      {leading ??
        (icon && (
          <View style={styles.iconBubble}>
            <Icon name={icon} color={theme.accent} size={20} />
          </View>
        ))}
      <View style={styles.rowText}>
        <Text textBreakStrategy="balanced" style={styles.rowTitle}>
          {title}
        </Text>
        {detail ? (
          <Text textBreakStrategy="balanced" style={styles.rowDetail}>
            {detail}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text
          textBreakStrategy="balanced"
          style={styles.rowValue}
          numberOfLines={1}
        >
          {value}
        </Text>
      ) : null}
      {trailing ? <View style={styles.rowTrailing}>{trailing}</View> : null}
      {onPress && !trailing ? (
        <View
          style={
            expanded === undefined
              ? undefined
              : { transform: [{ rotate: expanded ? '-90deg' : '90deg' }] }
          }
        >
          <Icon name="chevron" color={theme.faint} size={18} />
        </View>
      ) : null}
    </>
  );
  if (!onPress)
    return (
      <View
        style={styles.row}
        accessible
        accessibilityLabel={
          accessibilityLabel ??
          [title, value, detail].filter(Boolean).join(', ')
        }
      >
        {content}
      </View>
    );
  return (
    <Pressable
      accessibilityRole={checked === undefined ? 'button' : 'switch'}
      accessibilityLabel={
        accessibilityLabel ?? [title, value, detail].filter(Boolean).join(', ')
      }
      accessibilityState={{ expanded, checked, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {content}
    </Pressable>
  );
}

function SwitchIndicator({ checked }: { checked: boolean }) {
  const motion = useMotion();
  const position = checked ? (I18nManager.isRTL ? -20 : 20) : 0;
  const [thumb] = useState(() => new Animated.Value(position));
  const previous = useRef(position);
  useEffect(() => {
    const moved = previous.current !== position;
    previous.current = position;
    if (!motion) {
      thumb.setValue(position);
      return;
    }
    if (!moved) return;
    const animation = Animated.timing(thumb, {
      toValue: position,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
      isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [motion, position, thumb]);
  return (
    <View style={[styles.switchTrack, checked && styles.switchOn]}>
      <Animated.View
        style={[
          styles.switchThumb,
          checked && styles.switchThumbOn,
          { transform: [{ translateX: thumb }] },
        ]}
      />
    </View>
  );
}

export function InlineSwitch({
  accessibilityLabel,
  accessibilityHint,
  value,
  onValueChange,
  disabled = false,
}: {
  accessibilityLabel: string;
  accessibilityHint?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      style={[styles.inlineSwitch, disabled && styles.disabled]}
    >
      <SwitchIndicator checked={value} />
    </Pressable>
  );
}

export function ToggleRow({
  icon,
  leading,
  title,
  detail,
  value,
  onChange,
  disabled = false,
  discloseDetail = false,
  accessibilityLabel,
}: {
  icon?: IconName;
  leading?: ReactNode;
  title: string;
  detail?: string;
  value: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  discloseDetail?: boolean;
  accessibilityLabel?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const row = (
    <Row
      icon={icon}
      leading={leading}
      title={title}
      detail={discloseDetail ? undefined : detail}
      onPress={() => onChange(!value)}
      accessibilityLabel={accessibilityLabel}
      checked={value}
      disabled={disabled}
      trailing={<SwitchIndicator checked={value} />}
    />
  );
  if (!discloseDetail || !detail) return row;
  return (
    <View>
      <View style={styles.toggleWithHelp}>
        <View style={styles.rowText}>{row}</View>
        <InfoButton
          label={title}
          expanded={expanded}
          onPress={() => setExpanded(!expanded)}
        />
      </View>
      {expanded && (
        <View style={{ paddingHorizontal: 12, paddingBottom: 12 }}>
          <Body muted>{detail}</Body>
        </View>
      )}
    </View>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

/** Exact values aligned with their meaning; adapt to large type rather than clip digits. */
export function MetricLine({ label, value }: { label: string; value: string }) {
  const { fontScale, width } = useWindowDimensions();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={[
        styles.metricLine,
        (fontScale > 1.3 || width < 340) && {
          flexDirection: 'column',
          alignItems: 'flex-start',
        },
      ]}
    >
      <Text textBreakStrategy="balanced" style={styles.metricLabel}>
        {label}
      </Text>
      <Text textBreakStrategy="balanced" style={styles.metricValue}>
        {value}
      </Text>
    </View>
  );
}

export function CheckRow({
  title,
  value,
  onChange,
  disabled = false,
  leading,
  compact = false,
}: {
  title: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  leading?: ReactNode;
  compact?: boolean;
}) {
  const { theme } = useUnistyles();
  const outlined = usesOutlinedSurfaces(theme);
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={title}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={({ pressed }) => [
        styles.row,
        compact && { minHeight: 48, paddingVertical: 8 },
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {leading}
      <Text textBreakStrategy="balanced" style={[styles.rowTitle, { flex: 1 }]}>
        {title}
      </Text>
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: 12,
          borderWidth: outlined ? OUTLINE_WIDTH : 1.5,
          borderColor: value ? theme.accent : theme.muted,
          backgroundColor: outlined
            ? theme.control
            : value
              ? theme.accentFill
              : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {value && (
          <Icon
            name="check"
            size={18}
            color={outlined ? theme.accent : theme.onAccent}
          />
        )}
      </View>
    </Pressable>
  );
}

/** Short visual separator; decorative and excluded from accessibility traversal. */
export function StatDivider({ inverse = false }: { inverse?: boolean }) {
  const { theme } = useUnistyles();
  return (
    <View
      accessible={false}
      importantForAccessibility="no"
      pointerEvents="none"
      style={{
        width: 1,
        height: 30,
        alignSelf: 'center',
        backgroundColor: inverse ? theme.heroMuted : theme.border,
        opacity: inverse ? 0.3 : 0.65,
      }}
    />
  );
}

/** Large number with a small label, for KPI tiles. */
export function Stat({
  value,
  label,
  accessibilityLabel,
  inverse = false,
  compact = false,
  centered = false,
}: {
  value: string;
  label: string;
  accessibilityLabel?: string;
  inverse?: boolean;
  /** Smaller value for dense grids of three. */
  compact?: boolean;
  /** Centre the value and keep the label on one line, shrinking it to fit (summary grids). */
  centered?: boolean;
}) {
  const { theme } = useUnistyles();
  const { fontScale } = useWindowDimensions();
  const size = compact ? Math.round(theme.numberSize * 0.74) : theme.numberSize;
  return (
    <View
      style={[styles.stat, centered && styles.statCentered]}
      accessible
      accessibilityLabel={accessibilityLabel ?? `${label}: ${value}`}
    >
      {/* A value shrunk to fit keeps the full line height, so labels in a row stay level. */}
      <View
        style={[
          styles.statValueLine,
          { minHeight: Math.ceil(size * fontScale * 1.4) },
        ]}
      >
        <Text
          textBreakStrategy="balanced"
          style={[
            styles.statValue,
            compact && { fontSize: size },
            inverse && styles.inverse,
            centered && styles.textCentered,
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {value}
        </Text>
      </View>
      <Text
        textBreakStrategy="balanced"
        style={[
          styles.statLabel,
          inverse && styles.inverseMuted,
          centered && styles.textCentered,
        ]}
        numberOfLines={centered ? 1 : undefined}
        adjustsFontSizeToFit={centered}
        minimumFontScale={0.75}
      >
        {label}
      </Text>
    </View>
  );
}

export function Pill({
  label,
  tone = 'ok',
}: {
  label: string;
  tone?: 'ok' | 'warn' | 'off';
}) {
  return (
    <View
      style={[
        styles.pill,
        tone === 'warn' && styles.pillWarn,
        tone === 'off' && styles.pillOff,
      ]}
    >
      <Text
        textBreakStrategy="balanced"
        style={[
          styles.pillText,
          tone === 'warn' && styles.pillWarnText,
          tone === 'off' && styles.pillOffText,
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

export function Button({
  label,
  accessibilityLabel,
  onPress,
  variant = 'filled',
  disabled = false,
  icon,
  compact = false,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  variant?: 'filled' | 'tonal' | 'text' | 'danger' | 'safe';
  disabled?: boolean;
  icon?: IconName;
  compact?: boolean;
}) {
  const { theme } = useUnistyles();
  const motion = useMotion();
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!motion || disabled) scale.setValue(1);
    return () => scale.stopAnimation();
  }, [scale, motion, disabled]);
  const press = (pressed: boolean) => {
    if (motion)
      Animated.timing(scale, {
        toValue: pressed ? 0.97 : 1,
        duration: pressed ? 90 : 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
        isInteraction: false,
      }).start();
  };
  const outlined = usesOutlinedSurfaces(theme);
  const color =
    variant === 'filled' && !outlined
      ? theme.onAccent
      : variant === 'safe'
        ? theme.safe
        : variant === 'danger'
          ? theme.danger
          : theme.accent;
  return (
    <Animated.View style={[styles.buttonFrame, { transform: [{ scale }] }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        onPressIn={() => press(true)}
        onPressOut={() => press(false)}
        style={({ pressed }) => [
          styles.button,
          compact && { paddingHorizontal: 10 },
          variant === 'tonal' && styles.tonal,
          variant === 'text' && styles.textButton,
          variant === 'danger' && styles.dangerButton,
          variant === 'safe' && { backgroundColor: theme.safeSoft },
          outlined && {
            backgroundColor: theme.control,
            borderColor:
              variant === 'tonal' || variant === 'text' ? theme.border : color,
            borderWidth: OUTLINE_WIDTH,
          },
          pressed && styles.buttonPressed,
          disabled && styles.disabled,
        ]}
      >
        {icon ? <Icon name={icon} color={color} size={20} /> : null}
        <Text
          textBreakStrategy="balanced"
          style={[styles.buttonLabel, { color }]}
        >
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

/** −/+ control for small integers; large touch targets, value announced. */
export function Stepper({
  value,
  onChange,
  min,
  max,
  step = 1,
  suffix,
  label,
  displayValue,
  accessibilityLabels,
}: {
  value: number;
  onChange: (next: number) => void;
  min: number;
  max: number;
  step?: number;
  suffix: string;
  label: string;
  displayValue?: string;
  accessibilityLabels?: { value: string; increase: string; decrease: string };
}) {
  return (
    <View
      style={styles.stepper}
      accessible
      accessibilityLabel={
        accessibilityLabels?.value ?? `${label}: ${value} ${suffix}`
      }
      accessibilityActions={[
        { name: 'increment', label: accessibilityLabels?.increase },
        { name: 'decrement', label: accessibilityLabels?.decrease },
      ]}
      onAccessibilityAction={event =>
        onChange(
          Math.min(
            max,
            Math.max(
              min,
              value +
                (event.nativeEvent.actionName === 'increment' ? step : -step),
            ),
          ),
        )
      }
    >
      <Pressable
        accessibilityLabel={
          accessibilityLabels?.decrease ?? `Decrease ${label}`
        }
        onPress={() => onChange(Math.max(min, value - step))}
        style={({ pressed }) => [styles.stepButton, pressed && styles.pressed]}
      >
        <Text textBreakStrategy="balanced" style={styles.stepSign}>
          −
        </Text>
      </Pressable>
      <View style={styles.stepValueBox}>
        <Text textBreakStrategy="balanced" style={styles.stepValue}>
          {displayValue ?? value}
        </Text>
        <Text textBreakStrategy="balanced" style={styles.stepSuffix}>
          {suffix}
        </Text>
      </View>
      <Pressable
        accessibilityLabel={
          accessibilityLabels?.increase ?? `Increase ${label}`
        }
        onPress={() => onChange(Math.min(max, value + step))}
        style={({ pressed }) => [styles.stepButton, pressed && styles.pressed]}
      >
        <Text textBreakStrategy="balanced" style={styles.stepSign}>
          +
        </Text>
      </Pressable>
    </View>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  disabled = false,
  singleLine = false,
}: {
  options: {
    value: T;
    label: string;
    icon?: IconName;
    accessibilityLabel?: string;
  }[];
  value: T;
  onChange: (next: T) => void;
  label: string;
  disabled?: boolean;
  singleLine?: boolean;
}) {
  const { theme } = useUnistyles();
  const { fontScale, width } = useWindowDimensions();
  const wrap = options.length > 2 && width / fontScale < 310;
  return (
    <View
      style={[styles.segmented, wrap && styles.segmentedWrap]}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
    >
      {options.map(option => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.accessibilityLabel ?? option.label}
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.segment,
              wrap && styles.segmentWrapped,
              selected && styles.segmentOn,
              pressed && styles.buttonPressed,
              disabled && styles.disabled,
            ]}
          >
            <View style={styles.segmentContent}>
              {option.icon && (
                <Icon
                  name={option.icon}
                  size={16}
                  color={selected ? theme.text : theme.muted}
                />
              )}
              <Text
                textBreakStrategy="balanced"
                numberOfLines={singleLine && !wrap ? 1 : undefined}
                adjustsFontSizeToFit={singleLine && !wrap}
                minimumFontScale={0.9}
                style={[styles.segmentText, selected && styles.segmentTextOn]}
              >
                {option.label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Thin horizontal proportion bar. */
export function Meter({ value, color }: { value: number; color: string }) {
  return (
    <View style={styles.meterTrack}>
      <View
        style={[
          styles.meterFill,
          {
            width: `${Math.max(0, Math.min(100, value * 100))}%`,
            backgroundColor: color,
          },
        ]}
      />
    </View>
  );
}

const LIST_CARD_INSET = 6;

const styles = StyleSheet.create(theme => ({
  cardHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  // Unpadded (list) cards: the card's own inset plus this one equals the padded cards'
  // spacing, so titles line up whichever card type or Appearance spacing is used.
  cardHeadingInset: {
    paddingHorizontal: theme.spacing - LIST_CARD_INSET,
    paddingTop: 12,
    paddingBottom: 6,
  },
  cardTextInset: {
    paddingHorizontal: theme.spacing - LIST_CARD_INSET,
    paddingVertical: 4,
  },
  cardTitle: {
    flex: 1,
    color: theme.text,
    fontSize: 17,
    lineHeight: 23,
    fontWeight: '700',
  },
  cardInfo: {
    paddingVertical: 10,
    borderTopWidth: NativeStyleSheet.hairlineWidth,
    borderBottomWidth: NativeStyleSheet.hairlineWidth,
    borderColor: theme.border,
  },
  inverseText: { color: theme.onHero },
  metricLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 5,
  },
  metricLabel: {
    color: theme.muted,
    fontSize: 14,
    lineHeight: 21,
    flexShrink: 1,
  },
  metricValue: {
    color: theme.text,
    fontSize: 19,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  // 36dp visual box + 6dp hit slop = 48dp target, without making headings taller;
  // the negative margin lines the icon up with the card's content edge.
  infoButton: {
    width: 36,
    height: 36,
    marginVertical: -6,
    marginRight: -6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: theme.surface,
    borderRadius: theme.corners,
    padding: theme.spacing,
    gap: 14,
    borderWidth: usesOutlinedSurfaces(theme)
      ? OUTLINE_WIDTH
      : NativeStyleSheet.hairlineWidth,
    borderColor: theme.border,
  },
  unpadded: { paddingHorizontal: LIST_CARD_INSET, paddingVertical: 4, gap: 0 },
  soft: { backgroundColor: theme.surfaceAlt, borderColor: theme.surfaceAlt },
  hero: { backgroundColor: theme.hero, borderColor: theme.hero },
  warn: { backgroundColor: theme.warnSoft, borderColor: theme.warnSoft },
  outlinedTone: usesOutlinedSurfaces(theme)
    ? { backgroundColor: theme.surface, borderColor: theme.border }
    : {},
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingHorizontal: 4,
  },
  section: {
    flexShrink: 1,
    color: theme.muted,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  title: {
    color: theme.text,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
  },
  body: { color: theme.text, fontSize: 15, lineHeight: 22 },
  muted: { color: theme.muted },
  center: { textAlign: 'center' },
  caption: { color: theme.faint, fontSize: 12, lineHeight: 17 },
  // Trailing pills align to the start of their own column; centre the box in the row.
  rowTrailing: { alignSelf: 'center' },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  pressed: { backgroundColor: theme.tint },
  iconBubble: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: usesOutlinedSurfaces(theme)
      ? theme.surface
      : theme.accentSoft,
    ...insetOutline(theme),
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: {
    color: theme.text,
    fontSize: 17,
    fontWeight: '500',
  },
  rowDetail: { color: theme.muted, fontSize: 13, lineHeight: 18 },
  rowValue: {
    color: theme.muted,
    fontSize: 15,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    maxWidth: '45%',
  },
  toggleWithHelp: { flexDirection: 'row', alignItems: 'center', paddingEnd: 8 },
  inlineSwitch: {
    minHeight: 48,
    minWidth: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  switchTrack: {
    width: 50,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    paddingHorizontal: usesOutlinedSurfaces(theme) ? 3 - OUTLINE_WIDTH : 3,
    backgroundColor: usesOutlinedSurfaces(theme) ? theme.control : theme.track,
    ...insetOutline(theme),
  },
  switchOn: {
    backgroundColor: usesOutlinedSurfaces(theme)
      ? theme.control
      : theme.accentFill,
    borderColor: usesOutlinedSurfaces(theme) ? theme.accent : undefined,
  },
  switchThumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: usesOutlinedSurfaces(theme) ? theme.muted : '#FFFFFF',
    borderColor: theme.border,
    borderWidth: usesOutlinedSurfaces(theme)
      ? 0
      : NativeStyleSheet.hairlineWidth,
    elevation: 1,
  },
  switchThumbOn: usesOutlinedSurfaces(theme)
    ? { backgroundColor: theme.accent }
    : {},
  divider: {
    height: NativeStyleSheet.hairlineWidth,
    backgroundColor: theme.border,
    marginHorizontal: 12,
  },
  stat: { flex: 1, gap: 2, minWidth: 0 },
  statCentered: { alignItems: 'stretch' },
  textCentered: { textAlign: 'center', alignSelf: 'stretch' },
  statValueLine: { justifyContent: 'flex-end' },
  statValue: {
    color: theme.text,
    fontSize: theme.numberSize,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    color: theme.muted,
    fontSize: 13,
    fontWeight: '500',
  },
  inverse: { color: theme.onHero },
  inverseMuted: { color: theme.heroMuted },
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: theme.accentSoft,
  },
  pillWarn: { backgroundColor: theme.warnSoft },
  pillOff: { backgroundColor: theme.surfaceAlt },
  pillText: { color: theme.accent, fontSize: 12, fontWeight: '700' },
  pillWarnText: { color: theme.warn },
  pillOffText: { color: theme.muted },
  buttonFrame: { flexShrink: 1 },
  button: {
    minHeight: 52,
    borderRadius: 28,
    paddingHorizontal: 20,
    paddingVertical: 8,
    backgroundColor: theme.accentFill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  tonal: { backgroundColor: theme.accentSoft },
  textButton: { backgroundColor: 'transparent', minHeight: 48 },
  dangerButton: { backgroundColor: theme.dangerSoft },
  buttonPressed: { opacity: 0.8 },
  disabled: { opacity: 0.45 },
  buttonLabel: {
    flexShrink: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.surfaceAlt,
    ...insetOutline(theme),
    borderRadius: 16,
    padding: 4,
  },
  stepButton: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepSign: { color: theme.accent, fontSize: 26, fontWeight: '500' },
  stepValueBox: { flex: 1, alignItems: 'center' },
  stepValue: {
    color: theme.text,
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  stepSuffix: { color: theme.muted, fontSize: 12 },
  segmentContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    flexShrink: 1,
  },
  segmentedWrap: { flexWrap: 'wrap' },
  segmentWrapped: { flexBasis: '45%', flexGrow: 1, flexShrink: 0 },
  segmented: {
    flexDirection: 'row',
    backgroundColor: theme.surfaceAlt,
    ...insetOutline(theme),
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 6,
    borderWidth: usesOutlinedSurfaces(theme)
      ? OUTLINE_WIDTH
      : NativeStyleSheet.hairlineWidth,
    borderColor: usesOutlinedSurfaces(theme) ? theme.border : 'transparent',
  },
  segmentOn: {
    backgroundColor: usesOutlinedSurfaces(theme) ? theme.control : theme.raised,
    borderColor: usesOutlinedSurfaces(theme) ? theme.accent : theme.border,
  },
  segmentText: {
    flexShrink: 1,
    textAlign: 'center',
    color: theme.muted,
    fontSize: 14,
    fontWeight: '600',
  },
  segmentTextOn: { color: theme.text },
  meterTrack: {
    alignSelf: 'stretch',
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.track,
    overflow: 'hidden',
  },
  meterFill: { height: 6, borderRadius: 3 },
}));
