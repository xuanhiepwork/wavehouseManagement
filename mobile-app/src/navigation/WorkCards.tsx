import { useState } from 'react';
import { Link } from 'expo-router';
import type { Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import { BrandIcon } from '../design/BrandIcon.tsx';
import { palette } from '../design/tokens.ts';
import type { WorkItem } from './work-items.ts';

const COLUMN_GAP = 10;
const ROW_GAP = 12;
const MIN_CELL_WIDTH = 98;
const MAX_COLUMNS = 3;
const TILE_TONES = [palette.primarySoft, palette.accentSoft, palette.beigeLight, palette.warningSurface] as const;

/**
 * Keep columns fixed for the whole section, independently of title length.
 * Measuring the parent is preferable to assuming the phone's screen width.
 * A narrow layout falls back to two/one columns without horizontal overflow.
 */
function useFixedGrid() {
  const [width, setWidth] = useState(0);
  const columns = width > 0
    ? Math.min(MAX_COLUMNS, Math.max(1, Math.floor((width + COLUMN_GAP) / (MIN_CELL_WIDTH + COLUMN_GAP))))
    : MAX_COLUMNS;
  const onLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    setWidth(previous => previous === next ? previous : next);
  };
  return { columns, onLayout };
}

function splitRows(items: readonly WorkItem[], columns: number): WorkItem[][] {
  const rows: WorkItem[][] = [];
  for (let index = 0; index < items.length; index += columns) {
    rows.push(items.slice(index, index + columns));
  }
  return rows;
}

const styles = StyleSheet.create({
  grid: { width: '100%', rowGap: ROW_GAP },
  row: { width: '100%', flexDirection: 'row', columnGap: COLUMN_GAP, alignItems: 'stretch' },
  // Empty slots preserve the exact same column centers on incomplete final rows.
  column: { flex: 1, minWidth: 0 },
  tile: {
    width: '100%', minHeight: 142, borderWidth: 1, borderColor: palette.border,
    borderRadius: 15, paddingHorizontal: 6, paddingTop: 9, paddingBottom: 9,
    alignItems: 'center', justifyContent: 'flex-start',
  },
  tileTop: { width: '100%', height: 44, alignItems: 'center', justifyContent: 'center' },
  tileIcon: {
    width: 44, height: 44, borderRadius: 13, backgroundColor: palette.beige,
    alignItems: 'center', justifyContent: 'center',
  },
  chevron: {
    position: 'absolute', right: 0, top: 8, color: palette.primary,
    fontSize: 15, fontWeight: '800',
  },
  // Anchor short and wrapped titles to the same bottom edge. Subtitles start
  // immediately below it rather than after a tall gap or a space-between.
  titleArea: {
    width: '100%', height: 32, marginTop: 5,
    alignItems: 'center', justifyContent: 'flex-end',
  },
  title: {
    width: '100%', fontSize: 12, lineHeight: 15, fontWeight: '800',
    color: palette.ink, textAlign: 'center',
  },
  detail: {
    width: '100%', marginTop: 2, fontSize: 10, lineHeight: 13,
    color: palette.muted, textAlign: 'center',
  },
  suggestion: {
    width: '100%', minHeight: 138, paddingHorizontal: 5,
    paddingTop: 10, paddingBottom: 10, borderWidth: 1,
    borderColor: palette.border, borderRadius: 15,
    alignItems: 'center', justifyContent: 'flex-start',
  },
  suggestionIcon: {
    alignSelf: 'center', width: 42, height: 42, borderRadius: 12,
    backgroundColor: palette.beige, alignItems: 'center', justifyContent: 'center',
  },
  suggestionTitle: {
    width: '100%', marginTop: 5, fontSize: 12, lineHeight: 16,
    color: palette.primary, fontWeight: '800', textAlign: 'center',
  },
  suggestionDetail: {
    width: '100%', marginTop: 2, fontSize: 10, lineHeight: 13,
    color: palette.muted, textAlign: 'center',
  },
  pressed: { opacity: 0.75, borderColor: palette.accent },
});

/** Work cards: stable 3-column centers, including a partially filled last row. */
export function WorkGrid({ items }: { items: readonly WorkItem[] }) {
  const { columns, onLayout } = useFixedGrid();
  const rows = splitRows(items, columns);
  return <View style={styles.grid} onLayout={onLayout}>
    {rows.map((row, rowIndex) => <View key={`work-row-${rowIndex}`} style={styles.row}>
      {row.map((item, itemIndex) => <View key={item.href} style={styles.column}>
        <Link href={item.href as Href} asChild>
          <Pressable accessibilityRole="link" accessibilityLabel={`${item.title}. ${item.subtitle}`}
            style={({ pressed }) => [styles.tile,
              { backgroundColor: TILE_TONES[(rowIndex * columns + itemIndex) % TILE_TONES.length] },
              pressed && styles.pressed]}>
            <View style={styles.tileTop}>
              <View style={styles.tileIcon}>
                <BrandIcon name={item.icon} color={palette.primary} size={23} />
              </View>
              <Text style={styles.chevron} accessibilityElementsHidden>›</Text>
            </View>
            <View style={styles.titleArea}>
              <Text allowFontScaling numberOfLines={2} style={styles.title}>{item.title}</Text>
            </View>
            <Text allowFontScaling numberOfLines={3} style={styles.detail}>{item.subtitle}</Text>
          </Pressable>
        </Link>
      </View>)}
      {Array.from({ length: columns - row.length }, (_, emptyIndex) =>
        <View key={`work-empty-${emptyIndex}`} style={styles.column} />)}
    </View>)}
  </View>;
}

/** Suggested actions: icon, title and subtitle are centered on the SAME axis. */
export function SuggestedList({ items }: { items: readonly WorkItem[] }) {
  const { columns, onLayout } = useFixedGrid();
  const rows = splitRows(items, columns);
  return <View style={styles.grid} onLayout={onLayout}>
    {rows.map((row, rowIndex) => <View key={`suggest-row-${rowIndex}`} style={styles.row}>
      {row.map((item, itemIndex) => <View key={item.href} style={styles.column}>
        <Link href={item.href as Href} asChild>
          <Pressable accessibilityRole="link" accessibilityLabel={`${item.title}. ${item.subtitle}`}
            style={({ pressed }) => [styles.suggestion,
              { backgroundColor: TILE_TONES[(rowIndex * columns + itemIndex + 1) % TILE_TONES.length] },
              pressed && styles.pressed]}>
            <View style={styles.suggestionIcon}>
              <BrandIcon name={item.icon} color={palette.primary} size={23} />
            </View>
            <Text allowFontScaling numberOfLines={2} style={styles.suggestionTitle}>{item.title}</Text>
            <Text allowFontScaling numberOfLines={3} style={styles.suggestionDetail}>{item.subtitle}</Text>
          </Pressable>
        </Link>
      </View>)}
      {Array.from({ length: columns - row.length }, (_, emptyIndex) =>
        <View key={`suggest-empty-${emptyIndex}`} style={styles.column} />)}
    </View>)}
  </View>;
}
