import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  type LinkingOptions,
  type NavigatorScreenParams,
} from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { AppState, StatusBar, View } from 'react-native';
import { warmHistory } from '../features/diary';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import NativeDiary from '../platform/specs/NativeDiary';
import { parseDiarySnapshot } from '../platform/diaryStatus';
import { TodayScreen } from '../features/today';
import { InsightsScreen } from '../features/insights';
import {
  ProtectionNavigator,
  type ProtectionRoutes,
} from '../features/protection';
import { SettingsScreen } from '../features/settings';
import { WelcomeScreen } from '../features/onboarding';
import { NavIcon, type NavSymbol } from '../ui/NavIcon';
import { applyAppearance, DEFAULT_ACCENT } from '../ui/theme';
import { MotionProvider, useMotion } from '../ui/Motion';
import { loadAppearance } from '../platform/appearance';
import { luminance } from '../ui/customPalette';
import { useUnistyles } from 'react-native-unistyles';
import { ResponsiveTabBar } from './ResponsiveTabBar';
import { LanguageContext, useLanguage } from '../localization/LanguageContext';
import {
  languages,
  messages,
  readLanguage,
  type AppLanguage,
} from '../localization/catalog';

type Tabs = {
  Today: undefined;
  Insights: undefined;
  Protect: NavigatorScreenParams<ProtectionRoutes> | undefined;
  Settings: undefined;
};
const Tab = createBottomTabNavigator<Tabs>();
const linking: LinkingOptions<Tabs> = {
  prefixes: ['attentionstats://'],
  config: {
    screens: {
      Today: 'today',
      Insights: 'insights',
      Protect: {
        path: 'protect',
        screens: {
          Overview: '',
          Focus: 'focus',
          Schedules: 'schedules',
          Breaks: 'breaks',
          Blocks: 'blocks',
          Budget: 'budget',
          EntryPause: 'entry-pause',
        },
      },
      // The counter's choices moved from Protect into Settings (ADR-156); old links land there.
      Settings: {
        path: 'settings',
        alias: ['convenience', 'reels', 'protect/counter'],
      },
    },
  },
};
const icons: Record<keyof Tabs, NavSymbol> = {
  Today: 'today',
  Insights: 'patterns',
  Protect: 'protect',
  Settings: 'settings',
};

function MainTabs({ onWelcome }: { onWelcome: () => void }) {
  const { language } = useLanguage();
  const copy = messages(language);
  const labels: Record<keyof Tabs, string> = {
    Today: copy.today,
    Insights: copy.insights,
    Protect: copy.protect,
    Settings: copy.settings,
  };
  useEffect(() => {
    void warmHistory();
    const listener = AppState.addEventListener('change', state => {
      // Keep the last results on screen; fresh ones replace them as they arrive.
      if (state === 'active') void warmHistory();
    });
    return () => listener.remove();
  }, []);
  const motion = useMotion();
  return (
    <Tab.Navigator
      tabBar={props => <ResponsiveTabBar {...props} />}
      initialRouteName="Today"
      backBehavior="history"
      screenOptions={({ route }) => ({
        headerShown: false,
        title: labels[route.name],
        tabBarAccessibilityLabel: labels[route.name],
        animation: motion ? 'fade' : 'none',
        tabBarIcon: ({ color, size }) => (
          <NavIcon name={icons[route.name]} color={color} size={size} />
        ),
      })}
    >
      <Tab.Screen name="Today">
        {({ navigation }) => (
          <TodayScreen
            onSetup={onWelcome}
            onProtect={() =>
              navigation.navigate('Protect', { screen: 'Overview' })
            }
            onQuickAction={(screen, quickStart) =>
              screen === 'Focus'
                ? navigation.navigate('Protect', {
                    screen,
                    params: { quickStart },
                    initial: false,
                  })
                : screen === 'Schedules'
                  ? navigation.navigate('Protect', {
                      screen,
                      params: { view: 'groups' },
                      initial: false,
                    })
                  : navigation.navigate('Protect', { screen, initial: false })
            }
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="Insights">
        {({ navigation }) => (
          <InsightsScreen
            onBreaks={() =>
              navigation.navigate('Protect', {
                screen: 'Breaks',
                params: { suggestedBreak: true },
                initial: false,
              })
            }
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="Protect" component={ProtectionNavigator} />
      <Tab.Screen name="Settings">
        {() => <SettingsScreen onWelcome={onWelcome} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

export default function App() {
  const [language, setLanguage] = useState<AppLanguage | null>(
    languages.length === 1 ? 'en' : null,
  );
  const [welcome, setWelcome] = useState<boolean | null>(null);
  // The tour opened again from Settings, as opposed to the first-run tour.
  const [replay, setReplay] = useState(false);
  const [appearanceLoaded, setAppearanceLoaded] = useState(false);
  useEffect(() => {
    if (languages.length === 1) return;
    let current = true;
    async function loadLanguage() {
      let saved: AppLanguage = 'en';
      try {
        if (NativeDiary)
          saved = readLanguage(await NativeDiary.getAppLanguage());
      } catch {
        // Keep the app available if the device-local preference cannot be read.
      }
      if (current) setLanguage(saved);
    }
    void loadLanguage();
    return () => {
      current = false;
    };
  }, []);
  async function chooseLanguage(next: AppLanguage) {
    if (!(await NativeDiary?.setAppLanguage(next)))
      throw new Error('App language was not saved');
    setLanguage(next);
  }
  useEffect(() => {
    let active = true;
    loadAppearance(DEFAULT_ACCENT)
      .then(value => {
        if (active) applyAppearance(value);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAppearanceLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    let active = true;
    if (!NativeDiary) {
      setWelcome(false);
      return;
    }
    NativeDiary.getSnapshot(1)
      .then(
        payload =>
          active && setWelcome(!parseDiarySnapshot(payload).onboardingSeen),
      )
      .catch(() => active && setWelcome(false));
    return () => {
      active = false;
    };
  }, []);
  const { theme: colors } = useUnistyles();
  const dark = luminance(colors.canvas) < 0.179;
  const base = dark ? DarkTheme : DefaultTheme;
  return (
    <LanguageContext.Provider
      value={{ language: language ?? 'en', chooseLanguage }}
    >
      <SafeAreaProvider>
        <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
        <NavigationContainer
          linking={linking}
          theme={{
            ...base,
            colors: {
              ...base.colors,
              background: colors.canvas,
              card: colors.surface,
              text: colors.text,
              primary: colors.accent,
              border: colors.border,
            },
          }}
        >
          <MotionProvider>
            {welcome === null || !appearanceLoaded || language === null ? (
              <View style={{ flex: 1, backgroundColor: colors.canvas }} />
            ) : welcome ? (
              <WelcomeScreen
                onDone={() => {
                  setReplay(false);
                  setWelcome(false);
                }}
                onClose={
                  replay
                    ? () => {
                        setReplay(false);
                        setWelcome(false);
                      }
                    : undefined
                }
              />
            ) : (
              <MainTabs
                onWelcome={() => {
                  setReplay(true);
                  setWelcome(true);
                }}
              />
            )}
          </MotionProvider>
        </NavigationContainer>
      </SafeAreaProvider>
    </LanguageContext.Provider>
  );
}
