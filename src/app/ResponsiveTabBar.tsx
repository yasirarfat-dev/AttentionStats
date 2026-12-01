import { CommonActions } from '@react-navigation/native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import {
  insetOutline,
  OUTLINE_WIDTH,
  usesOutlinedSurfaces,
} from '../ui/customPalette';

/** An inset tab bar that reflows when the available width cannot fit four labels. */
export function ResponsiveTabBar(props: BottomTabBarProps) {
  const { width, fontScale } = useWindowDimensions();
  const { state, descriptors, navigation, insets } = props;
  const { theme } = useUnistyles();
  const barWidth = Math.max(
    0,
    Math.min(560, width - insets.left - insets.right - 24),
  );
  const wrap = barWidth / fontScale < 295;
  return (
    <View
      style={[
        styles.safe,
        {
          paddingLeft: insets.left,
          paddingRight: insets.right,
          paddingBottom: Math.max(insets.bottom, 8),
        },
      ]}
    >
      <View style={[styles.bar, { width: barWidth }]}>
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          const descriptor = descriptors[route.key];
          if (!descriptor) return null;
          const { options } = descriptor;
          const color = focused ? theme.accent : theme.muted;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={
                options.tabBarAccessibilityLabel ?? options.title ?? route.name
              }
              accessibilityState={{ selected: focused }}
              testID={options.tabBarButtonTestID}
              onPress={() => {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                  data: {
                    behavior: {
                      scrollToTop:
                        focused &&
                        options.tabBarRepeatedPressBehavior?.scrollToTop !==
                          false,
                      popToTop:
                        focused &&
                        options.tabBarRepeatedPressBehavior?.popToTop !== false,
                    },
                  },
                });
                if (!focused && !event.defaultPrevented)
                  navigation.dispatch({
                    ...CommonActions.navigate(route.name, route.params),
                    target: state.key,
                  });
              }}
              onLongPress={() =>
                navigation.emit({ type: 'tabLongPress', target: route.key })
              }
              style={({ pressed }) => [
                styles.tab,
                wrap && styles.tabWide,
                focused && styles.selected,
                pressed && styles.pressed,
              ]}
            >
              {options.tabBarIcon?.({ focused, color, size: 24 })}
              <Text
                textBreakStrategy="balanced"
                style={[
                  styles.label,
                  { color },
                  focused && styles.labelSelected,
                ]}
              >
                {options.title ?? route.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create(theme => ({
  safe: { backgroundColor: theme.canvas, paddingTop: 4, alignItems: 'center' },
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: theme.raised,
    borderColor: theme.border,
    borderWidth: OUTLINE_WIDTH,
    borderRadius: 30,
    padding: 4,
  },
  tab: {
    width: '25%',
    minHeight: 54,
    paddingHorizontal: 4,
    paddingVertical: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    gap: 2,
  },
  tabWide: { width: '50%' },
  selected: {
    backgroundColor: usesOutlinedSurfaces(theme)
      ? theme.control
      : theme.accentSoft,
    ...insetOutline(theme),
  },
  pressed: { opacity: 0.65 },
  label: { fontSize: 11, fontWeight: '500', textAlign: 'center' },
  labelSelected: { fontWeight: '700' },
}));
