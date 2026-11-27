import { Alert, Linking, Platform } from 'react-native';
import { Body, Button, Card } from '../../ui/Kit';
import { Screen } from '../../ui/Screen';

async function openAndroidPrivacySettings() {
  for (const action of [
    'android.settings.PRIVACY_SETTINGS',
    'android.settings.SECURITY_SETTINGS',
  ]) {
    try {
      await Linking.sendIntent(action);
      return;
    } catch {
      // Some Android versions and manufacturers expose only Security settings.
    }
  }
  Alert.alert(
    'Open Android Settings',
    'Look for Privacy dashboard or Permission manager in Settings.',
  );
}

export function PermissionActivityScreen({ onBack }: { onBack: () => void }) {
  const hasDashboard = Number(Platform.Version) >= 31;
  return (
    <Screen
      title="Permission activity"
      back={{ label: 'Back to Settings', onPress: onBack }}
    >
      <Card title={hasDashboard ? 'Recent access' : 'App permissions'}>
        <Body>
          {hasDashboard
            ? 'Open Privacy dashboard in Android Settings. Choose Camera, Microphone, Location or another listed permission to see which apps used it and when. Android may also show how long each access lasted.'
            : 'Open Permission manager in Android Settings to see which apps have each permission. Android 12 and later can also show recent access in Privacy dashboard.'}
        </Body>
        <Button
          label="Open Android privacy settings"
          onPress={() => void openAndroidPrivacySettings()}
        />
      </Card>
      {hasDashboard && (
        <Card title="Camera and microphone in use">
          <Body>
            When Android shows a green indicator, swipe down and tap it to see
            which app or service is using your camera or microphone.
          </Body>
        </Card>
      )}
      <Body muted>Android manages this history and its live indicators.</Body>
    </Screen>
  );
}
