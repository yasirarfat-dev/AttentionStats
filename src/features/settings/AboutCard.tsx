import { Image, Linking, Pressable, Text, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Body, Caption, Card, Divider, Row } from '../../ui/Kit';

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
          {version && <Caption>Version {version}</Caption>}
          <Pressable
            accessibilityRole="link"
            hitSlop={{ top: 14, bottom: 14, left: 8, right: 8 }}
            onPress={onLicenses}
            style={styles.licenses}
          >
            {({ pressed }) => (
              <Text style={[styles.link, pressed && styles.pressed]}>
                Open-Source Licenses
              </Text>
            )}
          </Pressable>
        </View>
      </View>
      <Body muted>Open source, with zero ads or developer telemetry.</Body>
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
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 48, height: 48, borderRadius: 13 },
  name: { flex: 1, gap: 2 },
  brand: { color: theme.text, fontSize: 19, fontWeight: '700' },
  licenses: { alignSelf: 'flex-start', marginTop: 2 },
  link: {
    color: theme.muted,
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  pressed: { opacity: 0.6 },
}));
