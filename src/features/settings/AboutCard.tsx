import { Image, Linking, Text, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card, Divider, Row } from '../../ui/Kit';

export function AboutCard({
  version,
  repository,
  onLicenses,
}: {
  version?: string;
  repository: string;
  onLicenses: () => void;
}) {
  return (
    <Card title="About">
      <View style={styles.identity}>
        <Image
          accessible={false}
          source={require('../../assets/app-icon.png')}
          style={styles.logo}
        />
        <View style={styles.name}>
          <Text style={styles.brand}>Attention Stats</Text>
          {version && <Text style={styles.line}>Version {version}</Text>}
          <Text
            accessibilityRole="link"
            accessibilityHint="Shows the open-source licenses"
            onPress={onLicenses}
            style={styles.line}
          >
            <Text style={styles.link}>Open Source</Text>, No Ads, No Telemetry
          </Text>
        </View>
      </View>
      <View>
        <Divider />
        <Row
          title="Yasir Arfat"
          detail="Created by"
          icon="heart"
          onPress={() => Linking.openURL('https://yasirarfat.com')}
        />
        <Divider />
        <Row
          title="Convenience Labs"
          detail="Published by"
          icon="launch"
          onPress={() =>
            Linking.openURL(
              'https://play.google.com/store/apps/developer?id=Convenience+Labs',
            )
          }
        />
        <Divider />
        <Row
          icon="code"
          title="Source Code"
          detail="GPL-3.0 on GitHub"
          onPress={() => Linking.openURL(repository)}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create(theme => ({
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  logo: { width: 56, height: 56, borderRadius: 15 },
  name: { flex: 1, gap: 1 },
  brand: { color: theme.text, fontSize: 19, fontWeight: '700' },
  line: { color: theme.muted, fontSize: 13, lineHeight: 18 },
  link: { textDecorationLine: 'underline' },
}));
