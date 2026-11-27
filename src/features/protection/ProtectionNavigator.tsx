import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useMotion } from '../../ui/Motion';
import type { QuickFocusRequest } from './focusChoices';
import { FocusScreen } from './FocusScreen';
import { ProtectionToolScreen } from './ProtectionToolScreen';
import { ProtectScreen } from './ProtectScreen';
import { SchedulesScreen } from './SchedulesScreen';
import { BudgetScreen } from './BudgetScreen';
import { EntryPauseScreen } from './EntryPauseScreen';
import { ParentSummaryScreen } from './ParentSummaryScreen';

export type ProtectionRoutes = {
  Overview: undefined;
  Focus: { quickStart?: QuickFocusRequest } | undefined;
  Breaks: { suggestedBreak?: true } | undefined;
  Blocks: undefined;
  Counter: undefined;
  Budget: undefined;
  EntryPause: undefined;
  ParentSummary: undefined;
  Schedules: { packageName?: string; view?: 'groups' | 'slots' } | undefined;
};
const Stack = createNativeStackNavigator<ProtectionRoutes>();
export function ProtectionNavigator() {
  const motion = useMotion();
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: motion ? 'slide_from_right' : 'none',
      }}
    >
      <Stack.Screen name="Overview">
        {({ navigation }) => (
          <ProtectScreen
            onFocus={() => navigation.navigate('Focus')}
            onTool={tool => navigation.navigate(tool)}
            onSchedules={view => navigation.navigate('Schedules', { view })}
            onParentSummary={() => navigation.navigate('ParentSummary')}
          />
        )}
      </Stack.Screen>
      {(['Breaks', 'Blocks', 'Counter'] as const).map(tool => (
        <Stack.Screen key={tool} name={tool}>
          {({ navigation, route }) => (
            <ProtectionToolScreen
              tool={tool}
              suggestedBreak={
                tool === 'Breaks' && route.params?.suggestedBreak === true
              }
              onBack={() =>
                navigation.reset({ index: 0, routes: [{ name: 'Overview' }] })
              }
              onSchedules={packageName =>
                navigation.navigate('Schedules', { packageName })
              }
            />
          )}
        </Stack.Screen>
      ))}
      <Stack.Screen name="Focus">
        {({ navigation, route }) => (
          <FocusScreen
            quickStart={route.params?.quickStart}
            onBack={() =>
              navigation.reset({ index: 0, routes: [{ name: 'Overview' }] })
            }
            onSchedules={() => navigation.navigate('Schedules')}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="Budget">
        {({ navigation }) => (
          <BudgetScreen
            onBack={() =>
              navigation.reset({ index: 0, routes: [{ name: 'Overview' }] })
            }
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="EntryPause">
        {({ navigation }) => (
          <EntryPauseScreen
            onBack={() =>
              navigation.reset({ index: 0, routes: [{ name: 'Overview' }] })
            }
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="ParentSummary">
        {({ navigation }) => (
          <ParentSummaryScreen onBack={() => navigation.goBack()} />
        )}
      </Stack.Screen>
      <Stack.Screen name="Schedules">
        {({ navigation, route }) => (
          <SchedulesScreen
            packageName={route.params?.packageName}
            initialView={route.params?.view}
            onBack={() =>
              navigation.reset({ index: 0, routes: [{ name: 'Overview' }] })
            }
          />
        )}
      </Stack.Screen>
    </Stack.Navigator>
  );
}
