import { Fragment, useEffect, useState } from 'react';
import { Alert, AppState } from 'react-native';
import NativeDiary from '../../platform/specs/NativeDiary';
import { FocusChooser } from './FocusChooser';
import { FocusClock } from './FocusClock';
import { daysLabel, slotLabel } from './schedulePresentation';
import { useIsFocused } from '@react-navigation/native';
import { Body, Button, Card, Divider, Row } from '../../ui/Kit';
import { Screen } from '../../ui/Screen';
import type { ProtectionTool } from './ProtectionToolScreen';
import { useSchedules } from './useSchedules';
import { useLanguage } from '../../localization/LanguageContext';
import { messages } from '../../localization/catalog';

export function ProtectScreen({
  onFocus,
  onSchedules,
  onTool,
  onParentSummary,
}: {
  onFocus: () => void;
  onSchedules: (view?: 'groups' | 'slots') => void;
  onTool: (tool: ProtectionTool) => void;
  onParentSummary: () => void;
}) {
  const { language } = useLanguage();
  const copy = messages(language);
  const { snapshot, refresh, focus, busy, error } = useSchedules(false);
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    void refresh(false);
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void refresh(false);
    }, 5000);
    return () => clearInterval(timer);
  }, [focused, refresh]);
  const active = snapshot?.focus;
  const [quick, setQuick] = useState(true);
  const [chooser, setChooser] = useState(false);
  return (
    <Screen title={copy.protect}>
      <Card
        tone="soft"
        title="Focus"
        info="Start a voluntary timed session or set recurring time slots. Opening the chooser does not activate protection; review the selected apps and mode before Start."
      >
        <Row
          icon="clock"
          title="Focus Sessions"
          detail={
            active ? copy.focusSessionActive : 'On the fly or on a schedule'
          }
          expanded={quick}
          onPress={() => setQuick(!quick)}
        />
        {quick && (
          <>
            <Button label="Focus now" onPress={() => setChooser(true)} />
            <Button
              label="Scheduled focus"
              variant="tonal"
              onPress={() => onSchedules('slots')}
            />
          </>
        )}
      </Card>
      {error && (
        <Card tone="warn">
          <Body>{error}</Body>
          <Button
            label="Refresh protection"
            onPress={() => void refresh(false)}
            disabled={busy}
          />
        </Card>
      )}
      {active && (
        <Card
          tone="soft"
          title={copy.focusActiveHeading}
          info={copy.focusProtectRules}
        >
          <FocusClock
            remainingMs={active.remainingMs}
            durationMs={active.durationMs}
          />
          <Body muted>
            {snapshot.accessibility
              ? copy.focusServiceConnected
              : copy.focusServiceDisconnected}
          </Body>
          <Button
            label={copy.focusViewSession}
            variant="tonal"
            onPress={onFocus}
          />
          <Button
            label={copy.focusEndNow}
            onPress={() => void focus(null)}
            disabled={busy}
          />
        </Card>
      )}
      <Card
        title="Your Groups & Time Slots"
        info="Groups organize selected apps. Time slots apply recurring rules to those groups. Editing a group can affect its saved slots; changes require their existing review and Save flow."
        padded={false}
      >
        {snapshot?.groups.map(group => (
          <Fragment key={group.id}>
            <Row
              icon="layers"
              title={group.name}
              detail={`${group.packages.length} ${group.packages.length === 1 ? 'app' : 'apps'}`}
              onPress={() => onSchedules('groups')}
            />
            <Divider />
          </Fragment>
        ))}
        {snapshot?.windows.map(slot => (
          <Fragment key={slot.id}>
            <Row
              icon="clock"
              title={
                snapshot.groups.find(group => group.id === slot.groupId)
                  ?.name ?? 'Time slot'
              }
              detail={`${slotLabel(slot)}, ${daysLabel(slot.days)}`}
              value={slot.enabled ? 'On' : 'Off'}
              onPress={() => onSchedules('slots')}
            />
            <Divider />
          </Fragment>
        ))}
        <Row
          icon="grid"
          title="Edit Groups & Time Slots"
          detail="App lists and recurring schedules"
          onPress={() => onSchedules('groups')}
        />
      </Card>
      <Card
        title="Short-Video Boundaries"
        info="Mindful Breaks offers a gentle pause after your chosen video count or minutes. Short-video blocks sets daily video limits or blocks supported players; other app screens remain available."
        padded={false}
      >
        <Row
          icon="heart"
          title="Mindful Breaks"
          detail="A gentle pause at your limit"
          onPress={() => onTool('Breaks')}
        />
        <Divider />
        <Row
          icon="sun"
          title={copy.dailyBudget}
          detail="One limit across all video apps"
          onPress={() => onTool('Budget')}
        />
        <Divider />
        <Row
          icon="clock"
          title={copy.entryPause}
          detail={copy.entryPauseShortcut}
          onPress={() => onTool('EntryPause')}
        />
        <Divider />
        <Row
          icon="block"
          title="Short-Video Blocks"
          detail="Daily limits or a full block"
          onPress={() => onTool('Blocks')}
        />
      </Card>
      <Card
        title="Protection Lock"
        info="Optional. A parent approves extra time and protection changes in one of two ways: the phone's fingerprint (one touch, if a child's fingerprint is not saved on this phone) or an app PIN or pattern that works only in this app. Android Settings stay available."
        padded={false}
      >
        <Row
          icon="lock"
          title="Parent Approval"
          detail="Phone fingerprint or app PIN"
          onPress={async () => {
            if (!(await NativeDiary?.openProtectionLock()))
              Alert.alert('Protection Lock Unavailable', 'Please try again.');
          }}
        />
        <Divider />
        <Row
          icon="chart"
          title={copy.parentSummary}
          detail={copy.parentSummaryLink}
          onPress={onParentSummary}
        />
      </Card>
      <FocusChooser
        visible={chooser}
        onClose={() => {
          setChooser(false);
          void refresh(false);
        }}
        onCustomize={() => {
          setChooser(false);
          onSchedules('groups');
        }}
      />
    </Screen>
  );
}
