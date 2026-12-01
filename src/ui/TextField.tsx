import { useState } from 'react';
import { TextInput, type TextInputProps } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { OUTLINE_WIDTH, usesOutlinedSurfaces } from './customPalette';

export function TextField({
  style,
  onFocus,
  onBlur,
  ...props
}: TextInputProps) {
  const { theme } = useUnistyles();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      {...props}
      style={[
        style,
        usesOutlinedSurfaces(theme) && {
          backgroundColor: theme.surface,
          borderColor: focused ? theme.accent : theme.border,
          borderWidth: OUTLINE_WIDTH,
        },
      ]}
      onFocus={event => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={event => {
        setFocused(false);
        onBlur?.(event);
      }}
    />
  );
}
