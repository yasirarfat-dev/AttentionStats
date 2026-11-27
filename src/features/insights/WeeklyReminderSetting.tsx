import { useEffect, useState } from 'react';
import { AppState, PermissionsAndroid, Platform, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import NativeDiary from '../../platform/specs/NativeDiary';
import { Body, Button, SectionTitle } from '../../ui/Kit';
import { messages, type AppLanguage } from '../../localization/catalog';

type ReminderStatus = { enabled: boolean; available: boolean };

export function WeeklyReminderSetting({ language }: { language: AppLanguage }) {
  const copy = messages(language);
  const [status, setStatus] = useState<ReminderStatus>();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<
    'reminderLoadError' | 'reminderPermission' | 'reminderSaveError' | null
  >(null);
  useEffect(() => {
    if (!NativeDiary) return;
    let current = true;
    async function refresh() {
      try {
        const result = await NativeDiary?.getWeeklyReminder();
        if (current && result) setStatus(JSON.parse(result) as ReminderStatus);
      } catch {
        if (current) setMessage('reminderLoadError');
      }
    }
    void refresh();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') void refresh();
    });
    return () => {
      current = false;
      subscription.remove();
    };
  }, []);

  async function change(enabled: boolean) {
    if (!NativeDiary || saving) return;
    setSaving(true);
    setMessage(null);
    try {
      if (
        enabled &&
        Platform.OS === 'android' &&
        Number(Platform.Version) >= 33
      ) {
        const permission = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
        );
        if (permission !== PermissionsAndroid.RESULTS.GRANTED) {
          setMessage('reminderPermission');
          return;
        }
      }
      const changed = await NativeDiary.configureWeeklyReminder(enabled);
      setStatus(
        JSON.parse(await NativeDiary.getWeeklyReminder()) as ReminderStatus,
      );
      if (!changed) setMessage('reminderPermission');
    } catch {
      setMessage('reminderSaveError');
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.reminder}>
      <SectionTitle compact>{copy.sundayReminder}</SectionTitle>
      <Body>{copy.reminderInfo}</Body>
      {status?.enabled && !status.available && (
        <Body>{copy.reminderBlocked}</Body>
      )}
      {message ? <Body>{copy[message]}</Body> : null}
      <Button
        label={status?.enabled ? copy.reminderOff : copy.reminderOn}
        variant="tonal"
        disabled={!status || saving}
        onPress={() => void change(!status?.enabled)}
      />
    </View>
  );
}

const styles = StyleSheet.create({ reminder: { gap: 8 } });
