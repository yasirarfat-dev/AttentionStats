import { Fragment, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { useLanguage } from '../../localization/LanguageContext';
import { interpolate, messages } from '../../localization/catalog';
import { localeFormats } from '../../localization/localeFormats';
import NativeDiary from '../../platform/specs/NativeDiary';
import {
  parseProtection,
  type ProtectionSnapshot,
} from '../../platform/protectionStatus';
import { AppIcon } from '../../ui/Charts';
import { Body, Button, Card, CheckRow, Divider, Stepper } from '../../ui/Kit';
import { Screen } from '../../ui/Screen';
import { useAppIcons } from '../diary';
import { useSchedules } from './useSchedules';

type Pause = NonNullable<ProtectionSnapshot['entryPauses']>[number];
type Draft = { choices: Pause[]; revision: string };

export function EntryPauseScreen({ onBack }: { onBack: () => void }) {
  const { language } = useLanguage();
  const copy = messages(language);
  const format = useMemo(() => localeFormats(language), [language]);
  const { snapshot, apps, busy, error, refresh } = useSchedules();
  const [confirmed, setConfirmed] = useState<ProtectionSnapshot | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [review, setReview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const savingRef = useRef(false);
  const current =
    confirmed && BigInt(confirmed.revision) >= BigInt(snapshot?.revision ?? '0')
      ? confirmed
      : snapshot;
  const choices = draft?.choices ?? current?.entryPauses ?? [];
  const catalog = apps.filter(app => app.shortVideos);
  const packages = [
    ...new Set([
      ...catalog.map(app => app.packageName),
      ...choices.map(choice => choice.packageName),
    ]),
  ];
  const icons = useAppIcons(packages);
  const { theme } = useUnistyles();
  const name = (pkg: string) =>
    catalog.find(app => app.packageName === pkg)?.name ?? pkg;
  const pauseSummary = (app: string, seconds: number) =>
    interpolate(copy.pauseAppDuration, {
      app,
      duration: format.duration(seconds * 1_000),
    });
  const edit = (pkg: string, seconds: number | null) => {
    if (!current) return;
    setDraft({
      revision: draft?.revision ?? current.revision,
      choices: [
        ...choices.filter(choice => choice.packageName !== pkg),
        ...(seconds === null ? [] : [{ packageName: pkg, seconds }]),
      ],
    });
    setSaveError(false);
  };
  async function save() {
    if (!draft || !NativeDiary || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      setConfirmed(
        parseProtection(
          await NativeDiary.configureEntryPauses(
            JSON.stringify(draft.choices),
            draft.revision,
          ),
        ),
      );
      setDraft(null);
      setReview(false);
      setSaveError(false);
      void refresh();
    } catch {
      setSaveError(true);
      void refresh();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  return (
    <Screen
      title={copy.entryPause}
      back={{
        label: copy.backToProtect,
        destination: copy.protect,
        onPress: onBack,
      }}
    >
      {error && <Body>{copy.entryPauseLoadError}</Body>}
      {saveError && <Body>{copy.entryPauseSaveError}</Body>}
      {!current && busy ? (
        <Body muted>{copy.loadingEntryPauseApps}</Body>
      ) : !current ? (
        <Button
          label={copy.refreshEntryPauses}
          onPress={() => void refresh()}
        />
      ) : review ? (
        <>
          <Card title={copy.reviewEntryPauses}>
            {choices.length === 0 ? (
              <Body>{copy.turnOffEntryPauses}</Body>
            ) : (
              choices.map(choice => (
                <Body key={choice.packageName}>
                  {pauseSummary(name(choice.packageName), choice.seconds)}
                </Body>
              ))
            )}
            <Body muted>{copy.entryPauseDisclosure}</Body>
            {!current.accessibility && (
              <Body>{copy.entryPauseNeedsAccessibility}</Body>
            )}
          </Card>
          <Button
            label={saving ? copy.savingProtection : copy.saveEntryPauses}
            onPress={() => void save()}
            disabled={saving}
          />
          <Button
            label={copy.keepEditingProtection}
            variant="text"
            onPress={() => setReview(false)}
            disabled={saving}
          />
        </>
      ) : (
        <>
          <Card title={copy.chooseEntryPauseApps}>
            <Body>{copy.entryPauseHelp}</Body>
            {packages.length === 0 && (
              <Body muted>
                {busy ? copy.loadingEntryPauseApps : copy.noEntryPauseApps}
              </Body>
            )}
            {packages.map((pkg, index) => {
              const choice = choices.find(item => item.packageName === pkg);
              const app = name(pkg);
              return (
                <Fragment key={pkg}>
                  {index > 0 && <Divider />}
                  <CheckRow
                    leading={
                      <AppIcon
                        uri={icons[pkg]}
                        mark={app.slice(0, 1).toUpperCase()}
                        color={theme.faint}
                        size={36}
                      />
                    }
                    title={app}
                    value={!!choice}
                    disabled={busy}
                    onChange={on => edit(pkg, on ? 5 : null)}
                  />
                  {choice && (
                    <View style={styles.stepper}>
                      <Stepper
                        label={interpolate(copy.pauseForApp, { app })}
                        value={choice.seconds}
                        displayValue={format.count(String(choice.seconds))}
                        min={1}
                        max={30}
                        suffix={copy.pauseSecondsUnit}
                        accessibilityLabels={{
                          value: pauseSummary(app, choice.seconds),
                          decrease: interpolate(copy.decreaseEntryPause, {
                            app,
                          }),
                          increase: interpolate(copy.increaseEntryPause, {
                            app,
                          }),
                        }}
                        onChange={seconds => edit(pkg, seconds)}
                      />
                    </View>
                  )}
                </Fragment>
              );
            })}
          </Card>
          <Button
            label={copy.reviewEntryPauses}
            disabled={!draft || busy}
            onPress={() => setReview(true)}
          />
          {draft && (
            <Button
              label={copy.discardProtectionDraft}
              variant="text"
              onPress={() => {
                setDraft(null);
                setSaveError(false);
              }}
            />
          )}
        </>
      )}
    </Screen>
  );
}

// Line the stepper up with the app row above it, as in Mindful Breaks.
const styles = StyleSheet.create({ stepper: { paddingHorizontal: 12 } });
