import type { DiarySnapshot } from '../../platform/diaryStatus';
import { useLanguage } from '../../localization/LanguageContext';
import { interpolate, messages } from '../../localization/catalog';
import { localeFormats } from '../../localization/localeFormats';
import { Body, Button, Card, Title } from '../../ui/Kit';

export function BudgetProgress({
  budget,
  onReview,
}: {
  budget: DiarySnapshot['budget'];
  onReview?: () => void;
}) {
  const { language } = useLanguage();
  if (!budget?.enabled) return null;
  const copy = messages(language);
  const format = localeFormats(language);
  const remaining = BigInt(budget.count) - BigInt(budget.todayCount);
  return (
    <Card title={copy.dailyBudget}>
      <Title>
        {interpolate(copy.budgetRecorded, {
          count: format.count(budget.todayCount),
          limit: format.count(String(budget.count)),
        })}
      </Title>
      <Body>
        {remaining > 0n
          ? interpolate(copy.budgetRemaining, {
              count: format.count(String(remaining)),
            })
          : copy.budgetReached}
      </Body>
      <Body muted>
        {interpolate(copy.budgetScope, { date: format.date(budget.day) })}
      </Body>
      {!budget.available && <Body>{copy.budgetBlockingUnavailable}</Body>}
      {onReview && (
        <Button label={copy.reviewBudget} variant="text" onPress={onReview} />
      )}
    </Card>
  );
}
