import { useRef, useState, type ComponentRef } from 'react';
import {
  AccessibilityInfo,
  findNodeHandle,
  Pressable,
  Text,
  View,
} from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { insetOutline, usesOutlinedSurfaces } from '../../ui/customPalette';
import { useLanguage } from '../../localization/LanguageContext';
import { messages } from '../../localization/catalog';
import { Icon } from '../../ui/Icon';
import { Body, Button, Divider, InfoButton, Row } from '../../ui/Kit';
import { Sheet } from '../../ui/Sheet';
import { FocusChooser, type QuickFocusRequest } from '../protection';

export type QuickDestination =
  'Focus' | 'Schedules' | 'Breaks' | 'Blocks' | 'Budget';

/** Centered shortcuts open existing review/edit flows; opening the card changes no settings. */
export function QuickActions({
  onNavigate,
}: {
  onNavigate: (
    destination: QuickDestination,
    quickStart?: QuickFocusRequest,
  ) => void;
}) {
  const { language } = useLanguage();
  const copy = messages(language);
  const { theme } = useUnistyles();
  const [visible, setVisible] = useState(false);
  const [chooser, setChooser] = useState(false);
  const [help, setHelp] = useState(false);
  const trigger = useRef<ComponentRef<typeof View>>(null);
  const heading = useRef<ComponentRef<typeof Text>>(null);
  const close = (restoreFocus = true) => {
    setVisible(false);
    if (restoreFocus)
      requestAnimationFrame(() => {
        const handle = findNodeHandle(trigger.current);
        if (handle) AccessibilityInfo.setAccessibilityFocus(handle);
      });
  };
  const open = (
    destination: QuickDestination,
    quickStart?: QuickFocusRequest,
  ) => {
    close(false);
    onNavigate(destination, quickStart);
  };
  return (
    <>
      <Pressable
        ref={trigger}
        accessibilityRole="button"
        accessibilityLabel={copy.quickActions}
        accessibilityHint={copy.quickActionsHint}
        accessibilityState={{ expanded: visible }}
        style={({ pressed }) => [styles.trigger, pressed && styles.pressed]}
        onPress={() => setVisible(true)}
      >
        <Icon name="bolt" size={24} color={theme.accent} />
      </Pressable>
      <Sheet
        visible={visible}
        dismissLabel={copy.closeQuickActions}
        onClose={() => close()}
        onShow={() => {
          const handle = findNodeHandle(heading.current);
          if (handle) AccessibilityInfo.setAccessibilityFocus(handle);
        }}
        footer={
          <Button
            label={copy.closeQuickActions}
            variant="text"
            onPress={() => close()}
          />
        }
      >
        <View style={styles.heading}>
          <Text
            textBreakStrategy="balanced"
            ref={heading}
            accessibilityRole="header"
            style={styles.title}
          >
            {copy.quickActions}
          </Text>
          <InfoButton
            label={copy.quickActions}
            accessibilityLabel={copy.aboutQuickActions}
            expanded={help}
            onPress={() => setHelp(!help)}
          />
        </View>
        {help && <Body muted>{copy.quickActionsInfo}</Body>}
        <Button
          label={copy.focusNow}
          onPress={() => {
            close(false);
            setChooser(true);
          }}
        />
        <Divider />
        <Row
          icon="heart"
          title={copy.adjustBreaks}
          onPress={() => open('Breaks')}
        />
        <Divider />
        <Row
          icon="block"
          title={copy.manageVideoLimits}
          onPress={() => open('Blocks')}
        />
      </Sheet>
      <FocusChooser
        visible={chooser}
        onClose={() => {
          setChooser(false);
          close();
        }}
        onCustomize={() => {
          setChooser(false);
          open('Schedules');
        }}
      />
    </>
  );
}

const styles = StyleSheet.create(theme => ({
  trigger: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: usesOutlinedSurfaces(theme)
      ? theme.control
      : theme.accentSoft,
    ...insetOutline(theme),
  },
  pressed: { opacity: 0.7 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: {
    flex: 1,
    color: theme.text,
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
}));
