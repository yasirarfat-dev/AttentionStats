import { useEffect, useState } from 'react';
import { TextField } from '../../ui/TextField';
import { Keyboard, Text, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Icon } from '../../ui/Icon';
import { Body, Button } from '../../ui/Kit';
import { Sheet } from '../../ui/Sheet';

const WORD = 'DELETE';
const WAIT_SECONDS = 10;

/**
 * Deleting irreplaceable, local-only history takes three deliberate steps:
 * a "before you delete" explanation that offers pausing instead, a second
 * confirmation naming what is lost, then typing DELETE after a short wait.
 */
/** "2.4 MB" style size for the reassurance copy. */
function size(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function useDeleteHistory({
  onPause,
  onDelete,
  storageBytes,
}: {
  onPause: () => unknown;
  onDelete: () => unknown;
  storageBytes: number;
}) {
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
  const cancel = () => setStep(0);
  const dialog = (
    <Sheet visible={step !== 0} center keyboard onClose={cancel}>
      {step === 3 ? (
        <TypeToConfirm
          onCancel={cancel}
          onConfirm={() => {
            cancel();
            void onDelete();
          }}
        />
      ) : (
        <>
          <Text
            textBreakStrategy="balanced"
            accessibilityRole="header"
            style={styles.title}
          >
            {step === 1
              ? 'Before Erasing History'
              : 'Review Permanent Deletion'}
          </Text>
          <Body>
            {step === 1
              ? `Your local record uses ${size(storageBytes)}. You can keep your history or pause counting without deleting it.`
              : 'This erases history and choices from this phone. There is no local undo. The next step asks you to type DELETE and wait ten seconds.'}
          </Body>
          <Body muted>
            Erasing turns off automatic backups and removes pending restores.
            Copies already held by your backup provider or exported elsewhere
            may remain. Protection Lock stays configured; manage it in Protect.
          </Body>
          <Button label="Keep my history" variant="safe" onPress={cancel} />
          {step === 1 && (
            <Button
              label="Pause counting & keep history"
              variant="safe"
              onPress={() => {
                cancel();
                void onPause();
              }}
            />
          )}
          <Button
            label={
              step === 1
                ? 'Review history deletion'
                : 'Proceed to final erase confirmation'
            }
            variant="danger"
            onPress={() => setStep(step === 1 ? 2 : 3)}
          />
        </>
      )}
    </Sheet>
  );
  return { start: () => setStep(1), dialog };
}

function TypeToConfirm({
  onCancel,
  onConfirm,
}: {
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { theme } = useUnistyles();
  const [text, setText] = useState('');
  const [left, setLeft] = useState(WAIT_SECONDS);
  useEffect(() => {
    const timer = setInterval(
      () => setLeft(value => Math.max(0, value - 1)),
      1000,
    );
    return () => clearInterval(timer);
  }, []);
  const ready = left === 0 && text.trim().toUpperCase() === WORD;
  return (
    <>
      <View style={styles.icon}>
        <Icon name="trash" color={theme.danger} size={26} />
      </View>
      <Text
        textBreakStrategy="balanced"
        accessibilityRole="header"
        style={styles.title}
      >
        Type {WORD} to Erase Your History
      </Text>
      <Body muted>This is the last step. It cannot be undone.</Body>
      <TextField
        value={text}
        onChangeText={value => {
          setText(value);
          // Close the keyboard once the word is right so the next tap reaches the button.
          if (value.trim().toUpperCase() === WORD) Keyboard.dismiss();
        }}
        autoCapitalize="characters"
        autoCorrect={false}
        placeholder={WORD}
        placeholderTextColor={theme.faint}
        accessibilityLabel={`Type ${WORD} to confirm`}
        style={styles.input}
        returnKeyType="done"
      />
      <Button label="Keep my history" variant="safe" onPress={onCancel} />
      <Button
        label={left > 0 ? `Erase everything (${left}s)` : 'Erase everything'}
        accessibilityLabel={
          left > 0
            ? `Erase everything in ${left} ${left === 1 ? 'second' : 'seconds'}`
            : 'Erase everything'
        }
        variant="danger"
        disabled={!ready}
        onPress={onConfirm}
      />
    </>
  );
}

const styles = StyleSheet.create(theme => ({
  icon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: theme.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: theme.text,
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  input: {
    backgroundColor: theme.surfaceAlt,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 52,
    color: theme.text,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 2,
  },
}));
