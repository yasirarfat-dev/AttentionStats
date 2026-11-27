import { useMemo, useState } from 'react';
import { useLanguage } from '../../localization/LanguageContext';
import { interpolate, messages } from '../../localization/catalog';
import { localeFormats } from '../../localization/localeFormats';
import { Body, Button, Card, Stepper, ToggleRow } from '../../ui/Kit';
import { Screen } from '../../ui/Screen';
import { useDiary } from '../diary';
import { BudgetProgress } from './BudgetProgress';

type Draft = { enabled: boolean; count: number; revision: string };

export function BudgetScreen({ onBack }: { onBack: () => void }) {
  const { language } = useLanguage();
  const copy = messages(language);
  const format = useMemo(() => localeFormats(language), [language]);
  const diary = useDiary(1);
  const { snapshot, busy, error } = diary;
  const budget = snapshot?.budget;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [review, setReview] = useState(false);
  const current = draft ?? {
    enabled: budget?.enabled ?? false,
    count: budget?.count ?? 100,
    revision: snapshot?.revision ?? '0',
  };
  const edit = (next: Partial<Draft>) => setDraft({ ...current, ...next });
  const available = !!budget && !!snapshot;
  const count = format.count(String(current.count));
  return (
    <Screen
      title={copy.dailyBudget}
      back={{
        label: copy.backToProtect,
        destination: copy.protect,
        onPress: onBack,
      }}
    >
      <BudgetProgress budget={budget} />
      {error && <Body>{error}</Body>}
      {!available ? (
        <Card>
          <Body>{busy ? copy.loadingBudget : copy.budgetUnavailable}</Body>
          <Button
            label={copy.refreshBudget}
            disabled={busy}
            onPress={() => void diary.refresh()}
          />
        </Card>
      ) : review ? (
        <>
          <Card title={copy.reviewBudget}>
            <Body>
              {current.enabled
                ? interpolate(copy.budgetReviewOn, { count })
                : copy.budgetReviewOff}
            </Body>
            <Body muted>{copy.budgetReviewInfo}</Body>
            {current.enabled && !budget.available && (
              <Body>{copy.budgetReviewUnavailable}</Body>
            )}
          </Card>
          <Button
            label={busy ? copy.savingProtection : copy.saveBudget}
            disabled={busy}
            onPress={() =>
              void diary
                .configure(
                  'budget',
                  current.enabled,
                  current.count,
                  15,
                  current.revision,
                )
                .then(ok => {
                  if (ok) {
                    setDraft(null);
                    setReview(false);
                  }
                })
            }
          />
          <Button
            label={copy.keepEditingBudget}
            variant="text"
            disabled={busy}
            onPress={() => setReview(false)}
          />
        </>
      ) : (
        <>
          <Card
            title={copy.budgetAcrossSources}
            info={copy.budgetEditorInfo}
            infoAccessibilityLabel={interpolate(copy.aboutSection, {
              title: copy.budgetAcrossSources,
            })}
          >
            <ToggleRow
              icon="sun"
              title={copy.useDailyBudget}
              accessibilityLabel={
                current.enabled ? copy.budgetSwitchOn : copy.budgetSwitchOff
              }
              value={current.enabled}
              disabled={busy}
              onChange={enabled => edit({ enabled })}
            />
            <Stepper
              label={copy.dailyBudgetAmount}
              value={current.count}
              displayValue={count}
              min={5}
              max={1000}
              step={5}
              suffix={copy.budgetDailyUnit}
              accessibilityLabels={{
                value: interpolate(copy.budgetAmountSpoken, { count }),
                decrease: copy.decreaseBudget,
                increase: copy.increaseBudget,
              }}
              onChange={count => {
                if (!busy) edit({ count });
              }}
            />
            <Body muted>{copy.budgetDraftInfo}</Body>
          </Card>
          <Button
            label={copy.reviewBudgetDraft}
            disabled={busy || !draft}
            onPress={() => setReview(true)}
          />
          {draft && (
            <Button
              label={copy.discardBudgetDraft}
              variant="text"
              disabled={busy}
              onPress={() => setDraft(null)}
            />
          )}
        </>
      )}
    </Screen>
  );
}
