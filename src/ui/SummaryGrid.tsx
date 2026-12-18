import { View, useWindowDimensions } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Stat, StatDivider } from './Kit';

export type SummaryCell = {
  key: string;
  value: string;
  label: string;
  accessibilityLabel?: string;
};

/**
 * Secondary statistics under a hero number: an even three-by-three grid, so every value has the
 * same width and rows line up. Narrow screens or large text fall back to one column.
 */
export function SummaryGrid({ cells }: { cells: SummaryCell[] }) {
  const { width, fontScale } = useWindowDimensions();
  const columns = width / fontScale < 330 ? 1 : 3;
  const rows: SummaryCell[][] = [];
  for (let index = 0; index < cells.length; index += columns)
    rows.push(cells.slice(index, index + columns));
  return (
    <View style={styles.grid}>
      {rows.map((row, rowIndex) => (
        <View
          key={row.map(cell => cell.key).join('|')}
          style={[styles.row, rowIndex > 0 && styles.rowRule]}
        >
          {row.map((cell, index) => (
            <View key={cell.key} style={styles.cell}>
              {index > 0 && <StatDivider inverse />}
              <View style={styles.value}>
                <Stat
                  inverse
                  compact={columns > 1}
                  centered={columns > 1}
                  value={cell.value}
                  label={cell.label}
                  accessibilityLabel={cell.accessibilityLabel}
                />
              </View>
            </View>
          ))}
          {Array.from({ length: columns - row.length }, (_, index) => (
            <View key={`empty-${index}`} style={styles.cell} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create(theme => ({
  grid: { marginTop: 6 },
  // The same hairline between every row, so all rows read as one even grid.
  row: { flexDirection: 'row', gap: 10, paddingVertical: 12 },
  rowRule: { borderTopWidth: 1, borderTopColor: `${theme.heroMuted}40` },
  cell: { flex: 1, flexDirection: 'row', gap: 10, minWidth: 0 },
  value: { flex: 1, minWidth: 0 },
}));
