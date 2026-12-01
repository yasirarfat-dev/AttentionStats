import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet as NativeStyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StyleSheet } from 'react-native-unistyles';
import { OUTLINE_WIDTH, usesOutlinedSurfaces } from './customPalette';
import { useMotion } from './Motion';

export function Sheet({
  visible,
  onClose,
  onShow,
  dismissLabel,
  center = false,
  keyboard = false,
  children,
  footer,
}: {
  visible: boolean;
  onClose: () => void;
  onShow?: () => void;
  dismissLabel?: string;
  center?: boolean;
  keyboard?: boolean;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const motion = useMotion();
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType={motion ? 'fade' : 'none'}
      onRequestClose={onClose}
      onShow={onShow}
    >
      <View style={styles.fill}>
        {dismissLabel ? (
          <Pressable
            style={styles.backdrop}
            accessibilityRole="button"
            accessibilityLabel={dismissLabel}
            onPress={onClose}
          />
        ) : (
          <View style={styles.backdrop} />
        )}
        <KeyboardAvoidingView
          pointerEvents="box-none"
          enabled={keyboard}
          behavior="padding"
          style={styles.fill}
        >
          <View
            pointerEvents="box-none"
            style={[
              styles.overlay,
              center && styles.center,
              {
                paddingTop: insets.top + 12,
                paddingBottom: insets.bottom + 12,
                paddingLeft: insets.left + 12,
                paddingRight: insets.right + 12,
              },
            ]}
          >
            <View style={styles.sheet} accessibilityViewIsModal>
              <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
                nestedScrollEnabled
              >
                {children}
              </ScrollView>
              {footer}
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create(theme => ({
  fill: { flex: 1 },
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  center: { justifyContent: 'center' },
  backdrop: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#00000072',
  },
  sheet: {
    width: '100%',
    maxWidth: 520,
    flexShrink: 1,
    padding: 18,
    gap: 8,
    backgroundColor: theme.raised,
    borderColor: theme.border,
    borderWidth: usesOutlinedSurfaces(theme)
      ? OUTLINE_WIDTH
      : NativeStyleSheet.hairlineWidth,
    borderRadius: 28,
  },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { gap: 12, paddingVertical: 2 },
}));
