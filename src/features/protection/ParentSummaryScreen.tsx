import { useCallback, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useLanguage } from '../../localization/LanguageContext';
import { interpolate, languageTag, messages } from '../../localization/catalog';
import { localeFormats } from '../../localization/localeFormats';
import NativeDiary from '../../platform/specs/NativeDiary';
import { Body, Button, Card } from '../../ui/Kit';
import { Screen } from '../../ui/Screen';

type Summary = {
  start: string;
  end: string;
  videos: string;
  sinceInstallation: boolean;
  noteEnabled: boolean;
  disconnectedAt: number | null;
  connected: boolean;
};

type SummaryMessage =
  | 'parentSummaryNoteEnabled'
  | 'parentSummaryNoteDisabled'
  | 'parentSummaryLockRequired'
  | 'parentSummaryApprovalCancelled'
  | 'parentSummaryRequestFailed';

export function ParentSummaryScreen({ onBack }: { onBack: () => void }) {
  const { language } = useLanguage();
  const copy = messages(language);
  const format = useMemo(() => localeFormats(language), [language]);
  const [summary, setSummary] = useState<Summary>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<SummaryMessage>();
  const generation = useRef(0);
  const afterApproval = useRef<Summary | undefined>(undefined);
  const expiry = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const clearPending = useCallback(() => {
    clearTimeout(expiry.current);
    afterApproval.current = undefined;
  }, []);

  useFocusEffect(
    useCallback(() => {
      const listener = AppState.addEventListener('change', state => {
        if (state !== 'active') {
          clearPending();
          setSummary(undefined);
        } else if (afterApproval.current) {
          setSummary(afterApproval.current);
          clearPending();
        }
      });
      return () => {
        generation.current++;
        listener.remove();
        clearPending();
        setSummary(undefined);
        setBusy(false);
        setMessage(undefined);
      };
    }, [clearPending]),
  );

  async function approve(noteEnabled?: boolean) {
    if (busy || !NativeDiary) return;
    const request = ++generation.current;
    clearPending();
    setSummary(undefined);
    setMessage(undefined);
    setBusy(true);
    try {
      if (noteEnabled !== undefined) {
        await NativeDiary.configureAccessibilityNote(noteEnabled);
        if (request === generation.current)
          setMessage(
            noteEnabled
              ? 'parentSummaryNoteEnabled'
              : 'parentSummaryNoteDisabled',
          );
        return;
      }
      const result = JSON.parse(
        await NativeDiary.getParentSummary(),
      ) as Summary;
      if (request !== generation.current) return;
      if (AppState.currentState === 'active') setSummary(result);
      else {
        // The native approval activity may finish just before the host resumes.
        afterApproval.current = result;
        expiry.current = setTimeout(clearPending, 2000);
      }
    } catch (error) {
      if (request !== generation.current) return;
      const code = (error as { code?: string })?.code;
      setMessage(
        code === 'LOCK_REQUIRED'
          ? 'parentSummaryLockRequired'
          : code === 'AUTH_CANCELLED'
            ? 'parentSummaryApprovalCancelled'
            : 'parentSummaryRequestFailed',
      );
    } finally {
      if (request === generation.current) setBusy(false);
    }
  }

  return (
    <Screen
      title={copy.parentSummary}
      back={{
        label: copy.backToProtect,
        destination: copy.protect,
        onPress: onBack,
      }}
    >
      {message ? <Body>{copy[message]}</Body> : null}
      {!summary && (
        <Card>
          <Body>{copy.parentSummaryIntro}</Body>
          <Button
            label={busy ? copy.parentSummaryWaiting : copy.parentSummaryOpen}
            onPress={() => void approve()}
            disabled={busy}
          />
        </Card>
      )}
      {summary && (
        <>
          <Card title={copy.parentSummaryWeek}>
            <Body>{format.range(summary.start, summary.end)}</Body>
            <Body>
              {interpolate(copy.parentSummaryCount, {
                count: format.count(summary.videos),
              })}
            </Body>
            <Body muted>
              {summary.sinceInstallation
                ? copy.parentSummaryPartialCoverage
                : copy.parentSummaryCoverage}
            </Body>
          </Card>
          <Card title={copy.parentSummaryConnection}>
            <Body>
              {summary.connected
                ? copy.parentSummaryConnected
                : copy.parentSummaryDisconnected}
            </Body>
            {summary.noteEnabled && (
              <Body>
                {summary.disconnectedAt === null
                  ? copy.parentSummaryNoNote
                  : interpolate(copy.parentSummaryLastNote, {
                      date: new Date(summary.disconnectedAt).toLocaleString(
                        languageTag(language),
                      ),
                    })}
              </Body>
            )}
            <Body muted>{copy.parentSummaryNoteInfo}</Body>
            <Button
              label={
                summary.noteEnabled
                  ? copy.parentSummaryDisableNote
                  : copy.parentSummaryEnableNote
              }
              variant="tonal"
              onPress={() => void approve(!summary.noteEnabled)}
              disabled={busy}
            />
          </Card>
        </>
      )}
    </Screen>
  );
}
