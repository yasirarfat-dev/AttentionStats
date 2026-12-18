import { useEffect, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { Text, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { insetOutline } from '../../ui/customPalette';
import { Card, Divider, Row } from '../../ui/Kit';
import { duration } from '../../ui/format';
import {
  distancePerspective,
  achievements,
  SWIPE_CM,
  WORDS_PER_MINUTE,
} from './perspective';

const explanation = [
  {
    title: 'Time on Screen',
    detail:
      'Comparisons use recorded short-video time and typical activity lengths to show what could fit in that time.',
  },
  {
    title: 'The World Meanwhile',
    detail:
      'World facts use published averages, such as a resting heart rate of 70 beats a minute and the 8.3 minutes sunlight takes to reach Earth. They happened while the videos played; they are not measurements of you.',
  },
  {
    title: 'Reading',
    detail: `Books and pages use roughly ${WORDS_PER_MINUTE} words per minute. Reading speed and editions vary.`,
  },
  {
    title: 'Thumb Travel',
    detail: `Distance assumes one ${SWIPE_CM} cm swipe for each counted video. Actual gestures can vary.`,
  },
];

const newVisitSeed = () => Math.floor(Math.random() * 2 ** 32);

export function PerspectiveCard({
  ms,
  videos,
  seed,
  title = 'Perspective',
  rangeLabel,
}: {
  ms: number;
  videos: number;
  seed: number;
  title?: string;
  rangeLabel?: string;
}) {
  const focused = useIsFocused();
  const [visitSeed, setVisitSeed] = useState(newVisitSeed);
  useEffect(() => {
    // Pick the next set while the screen is hidden to avoid changing a visible card.
    if (!focused) setVisitSeed(newVisitSeed);
  }, [focused]);
  const times = achievements(ms, 4, seed ^ visitSeed);
  const distance = distancePerspective(videos);
  if (!times.length && !distance) return null;
  const rows = distance ? [...times, distance] : times;
  return (
    <Card
      title={title}
      scope={rangeLabel}
      padded={false}
      info={
        <View style={styles.explanation}>
          {explanation.map(({ title: heading, detail }) => (
            <View key={heading} style={styles.explanationItem}>
              <Text accessibilityRole="header" style={styles.heading}>
                {heading}
              </Text>
              <Text style={styles.detail}>{detail}</Text>
            </View>
          ))}
        </View>
      }
    >
      {times.length > 0 && (
        <Text
          textBreakStrategy="balanced"
          style={[styles.detail, styles.intro]}
        >
          In {duration(ms)} of recorded short-video time…
        </Text>
      )}
      <View style={styles.rows}>
        {rows.map((item, index) => (
          <View key={item.key}>
            {index > 0 && <Divider />}
            <Row
              icon={item.icon}
              title={sentence(item.text)}
              detail={item.detail}
              accessibilityLabel={item.accessibilityLabel}
            />
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create(theme => ({
  explanation: { gap: 12, paddingVertical: 2 },
  explanationItem: { gap: 3 },
  heading: { color: theme.text, fontSize: 14, fontWeight: '700' },
  detail: { color: theme.muted, fontSize: 14, lineHeight: 20 },
  intro: { paddingHorizontal: 12, paddingTop: 2, paddingBottom: 8 },
  rows: {
    backgroundColor: theme.surfaceAlt,
    ...insetOutline(theme),
    borderRadius: Math.max(0, theme.corners - 6),
  },
}));

/** Each fact stands alone in the card, so it starts with a capital letter. */
function sentence(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
