import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
  getAppLanguage(): Promise<string>;
  setAppLanguage(language: string): Promise<boolean>;
  getParentSummary(): Promise<string>;
  configureAccessibilityNote(enabled: boolean): Promise<boolean>;
  getWeeklyReminder(): Promise<string>;
  configureWeeklyReminder(enabled: boolean): Promise<boolean>;
  getSnapshot(days: number): Promise<string>;
  getHistoryPage(endDay: string): Promise<string>;
  getHistoryRange(
    startDay: string,
    throughDay: string,
    pageEnd: string,
    pageSize: number,
    windowDays: number,
  ): Promise<string>;
  pickDate(
    label: string,
    value: string,
    minimum: string,
    maximum: string,
  ): Promise<string>;
  configure(
    action: string,
    enabled: boolean,
    count: number,
    minutes: number,
    expectedRevision: string,
  ): Promise<string>;
  openUsageSettings(): Promise<boolean>;
  openAppSettings(): Promise<boolean>;
  getAppIcons(packages: string[]): Promise<string>;
  openBatterySettings(): Promise<boolean>;
  pinWidget(): Promise<boolean>;
  openAppSchedules(): Promise<boolean>;
  openAppSchedule(packageName: string): Promise<boolean>;
  getAppSchedules(): Promise<string>;
  saveAppSchedules(document: string, expectedRevision: string): Promise<string>;
  configureEntryPauses(
    document: string,
    expectedRevision: string,
  ): Promise<string>;
  startFocus(
    packages: string[],
    minutes: number,
    expectedRevision: string,
  ): Promise<string>;
  startFocusMode(
    packages: string[],
    minutes: number,
    expectedRevision: string,
    allowOnly: boolean,
  ): Promise<string>;
  stopFocus(sessionId: string, expectedRevision: string): Promise<string>;
  getProtectableApps(): Promise<string>;
  openBackup(): Promise<boolean>;
  openProtectionLock(): Promise<boolean>;
  configureAppearance(document: string): Promise<string>;
  getAppearance(): Promise<string>;
  setAppearance(mode: string, accent: string, motion: boolean): Promise<string>;
}
export default TurboModuleRegistry.get<Spec>('NativeDiary');
