import { useRef, useState } from 'react';
import { Pressable } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useLanguage } from '../../localization/LanguageContext';
import {
  languageName,
  languages,
  messages,
  type AppLanguage,
} from '../../localization/catalog';
import { Body, Card, Divider } from '../../ui/Kit';
import { Icon } from '../../ui/Icon';
import { Screen } from '../../ui/Screen';

export function LanguageScreen({ onBack }: { onBack: () => void }) {
  const { language, chooseLanguage } = useLanguage();
  const copy = messages(language);
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  async function choose(next: AppLanguage) {
    if (pending.current || next === language) return;
    pending.current = true;
    setSaving(true);
    setFailed(false);
    try {
      await chooseLanguage(next);
    } catch {
      setFailed(true);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }
  return (
    <Screen
      title={copy.language}
      back={{
        label: copy.settings,
        destination: copy.settings,
        onPress: onBack,
      }}
    >
      <Body muted>{copy.languageNote}</Body>
      <Card padded={false}>
        {languages.map((choice, index) => (
          <Choice
            key={choice}
            choice={choice}
            separator={index > 0}
            checked={choice === language}
            disabled={saving}
            onPress={() => void choose(choice)}
          />
        ))}
      </Card>
      {failed && <Body>{copy.languageError}</Body>}
    </Screen>
  );
}

function Choice({
  choice,
  separator,
  checked,
  disabled,
  onPress,
}: {
  choice: AppLanguage;
  separator: boolean;
  checked: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const { theme } = useUnistyles();
  return (
    <>
      {separator && <Divider />}
      <Pressable
        accessibilityRole="radio"
        accessibilityLabel={languageName(choice)}
        accessibilityState={{ checked, disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [styles.choice, pressed && styles.pressed]}
      >
        <Body>{languageName(choice)}</Body>
        {checked ? <Icon name="check" color={theme.accent} size={20} /> : null}
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create(theme => ({
  choice: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  pressed: { backgroundColor: theme.tint },
}));
