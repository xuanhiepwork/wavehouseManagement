import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BrandBadge } from './BrandBadge';
import { BrandCard } from './BrandCard';
import { controls, palette, radii, spacing, typography, type SemanticTone } from './theme';

const GRID_GAP = 10;
const MIN_CELL_WIDTH = 98;
const MAX_COLUMNS = 3;

function calculateColumns(width: number): number {
  if (width <= 0) return MAX_COLUMNS;
  return Math.min(MAX_COLUMNS, Math.max(1, Math.floor((width + GRID_GAP) / (MIN_CELL_WIDTH + GRID_GAP))));
}

function splitIntoRows<T>(items: readonly T[], columns: number): T[][] {
  const rows: T[][] = [];
  for (let index = 0; index < items.length; index += columns) {
    rows.push(items.slice(index, index + columns));
  }
  return rows;
}

export interface DashboardAction {
  id: string;
  title: string;
  description?: string;
  /** Render a small brand-compatible icon supplied by the caller. */
  icon: React.ReactNode;
  disabled?: boolean;
}

export interface DashboardNotice {
  id: string;
  title: string;
  description?: string;
  tone: SemanticTone;
  status: string;
}

export interface BrandDashboardProps {
  displayName?: string;
  roleLabel: string;
  locationLabel?: string;
  /** Business date formatted by the host; this UI does not calculate a date. */
  dayLabel?: string;
  /** Short guidance chosen for the authenticated role. */
  heroDescription?: string;
  heroTitle?: string;
  todayTitle?: string;
  /** Existing authenticated content, such as real shift assignments and request state. */
  todayContent?: React.ReactNode;
  onViewAllWork?: () => void;
  footerNote?: string;
  workTitle?: string;
  workSubtitle?: string;
  actions: DashboardAction[];
  notices?: DashboardNotice[];
  recommendations?: DashboardAction[];
  onActionPress: (action: DashboardAction) => void;
  /** True only on a static demo: NEVER display test data as real operations. */
  isPreview?: boolean;
}

/**
 * Presentation-only Home. Receives already authorized work/actions from the host.
 * No hard-coded API route, user role claims, session state or counts.
 */
export function BrandDashboard({
  displayName,
  roleLabel,
  locationLabel,
  dayLabel,
  heroDescription,
  heroTitle = 'Không gian làm việc',
  todayTitle = 'Thông tin hôm nay',
  todayContent,
  onViewAllWork,
  footerNote,
  workTitle = 'Công việc của bạn',
  workSubtitle = 'Chọn công việc cần thực hiện',
  actions,
  notices = [],
  recommendations = [],
  onActionPress,
  isPreview = false,
}: BrandDashboardProps) {
  const [actionWidth, setActionWidth] = useState(0);
  const [recommendWidth, setRecommendWidth] = useState(0);
  const actionsCols = calculateColumns(actionWidth);
  const recCols = calculateColumns(recommendWidth);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {isPreview ? <Text style={styles.preview}>BẢN XEM TRƯỚC · DỮ LIỆU MINH HỌA</Text> : null}
      <View style={styles.hero}>
        <Text style={styles.brandWordmark}>ĐỘC LẬP · CÀ PHÊ</Text>
        <View style={styles.brandRule} />
        <Text allowFontScaling style={styles.greeting}>Xin chào{displayName ? `, ${displayName}` : ''}</Text>
        <Text allowFontScaling accessibilityRole="header" style={styles.heroTitle}>{heroTitle}</Text>
        {heroDescription ? <Text allowFontScaling style={styles.heroDescription}>{heroDescription}</Text> : null}
        <View style={styles.chips}>
          <View style={styles.chip}><Text style={styles.chipText}>{roleLabel}</Text></View>
          {locationLabel ? <View style={styles.chip}><Text style={styles.chipText}>{locationLabel}</Text></View> : null}
          {dayLabel ? <View style={styles.chip}><Text style={styles.chipText}>{dayLabel}</Text></View> : null}
        </View>
      </View>

      {todayContent ? (
        <View style={styles.section}>
          <Text allowFontScaling style={styles.sectionTitle}>{todayTitle}</Text>
          {todayContent}
        </View>
      ) : null}

      {notices.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Cần chú ý</Text>
          {notices.map((notice) => (
            <BrandCard key={notice.id} style={styles.notice}>
              <View style={styles.noticeTop}>
                <Text style={styles.noticeTitle}>{notice.title}</Text>
                <BrandBadge tone={notice.tone} label={notice.status} />
              </View>
              {notice.description ? <Text style={styles.description}>{notice.description}</Text> : null}
            </BrandCard>
          ))}
        </View>
      ) : null}

      <View style={styles.section}>
        <View style={styles.sectionHeadingRow}>
          <View style={styles.sectionHeadingText}>
            <Text allowFontScaling style={styles.sectionTitle}>{workTitle}</Text>
            <Text allowFontScaling style={styles.sectionSubtitle}>{workSubtitle}</Text>
          </View>
          {onViewAllWork ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Xem tất cả công việc"
              onPress={onViewAllWork} style={styles.viewAll}>
              <Text allowFontScaling style={styles.viewAllLabel}>Xem tất cả ›</Text>
            </Pressable>
          ) : null}
        </View>
        {actions.length ? (
          <View style={styles.grid} onLayout={event => {
            const width = Math.round(event.nativeEvent.layout.width);
            setActionWidth(previous => previous === width ? previous : width);
          }}>
            {splitIntoRows(actions, actionsCols).map((row, rowIndex) => (
              <View key={`home-work-row-${rowIndex}`} style={styles.gridRow}>
                {row.map((action) => (
                  <View key={action.id} style={styles.gridColumn}>
                    <Pressable
                      testID={`doclap-action-${action.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={action.title}
                      accessibilityHint={action.description}
                      accessibilityState={{ disabled: Boolean(action.disabled) }}
                      disabled={action.disabled}
                      onPress={() => onActionPress(action)}
                      style={({ pressed }) => [styles.workTile, pressed && styles.pressed, action.disabled && styles.inactive]}
                    >
                      <View style={styles.tileTop}>
                        <View style={styles.tileIcon}>{action.icon}</View>
                        <Text style={styles.tileChevron} accessibilityElementsHidden>›</Text>
                      </View>
                      <View style={styles.tileTitleArea}>
                        <Text allowFontScaling numberOfLines={2} style={styles.tileTitle}>{action.title}</Text>
                      </View>
                      {action.description ? (
                        <Text allowFontScaling numberOfLines={3} style={styles.tileDescription}>{action.description}</Text>
                      ) : null}
                    </Pressable>
                  </View>
                ))}
                {Array.from({ length: actionsCols - row.length }, (_, emptyIndex) => (
                  <View key={`home-work-empty-${emptyIndex}`} style={styles.gridColumn} />
                ))}
              </View>
            ))}
          </View>
        ) : (
          <BrandCard variant="subtle"><Text style={styles.description}>Hiện chưa có công việc được phân công.</Text></BrandCard>
        )}
      </View>

      {recommendations.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Đề Xuất</Text>
          <View style={styles.grid} onLayout={event => {
            const width = Math.round(event.nativeEvent.layout.width);
            setRecommendWidth(previous => previous === width ? previous : width);
          }}>
            {splitIntoRows(recommendations, recCols).map((row, rowIndex) => (
              <View key={`home-suggest-row-${rowIndex}`} style={styles.gridRow}>
                {row.map((action) => (
                  <View key={action.id} style={styles.gridColumn}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={action.title}
                      accessibilityHint={action.description}
                      accessibilityState={{ disabled: Boolean(action.disabled) }}
                      disabled={action.disabled}
                      onPress={() => onActionPress(action)}
                      style={({ pressed }) => [styles.suggestionTile, pressed && styles.pressed, action.disabled && styles.inactive]}
                    >
                      <View style={styles.suggestionIcon}>{action.icon}</View>
                      <Text allowFontScaling numberOfLines={2} style={styles.suggestionTitle}>{action.title}</Text>
                      {action.description ? (
                        <Text allowFontScaling numberOfLines={3} style={styles.suggestionDescription}>{action.description}</Text>
                      ) : null}
                    </Pressable>
                  </View>
                ))}
                {Array.from({ length: recCols - row.length }, (_, emptyIndex) => (
                  <View key={`home-suggest-empty-${emptyIndex}`} style={styles.gridColumn} />
                ))}
              </View>
            ))}
          </View>
        </View>
      ) : null}
      {footerNote ? <Text allowFontScaling style={styles.footerNote}>{footerNote}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.canvas },
  scroll: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.xxl, gap: spacing.md, width: '100%', maxWidth: controls.contentMaxWidth, alignSelf: 'center' },
  preview: { fontSize: typography.caption, fontWeight: '800', color: palette.warning, letterSpacing: 0.4 },
  hero: { backgroundColor: palette.burgundy, borderRadius: radii.card, padding: spacing.md, gap: spacing.xs },
  brandWordmark: { fontSize: typography.caption, color: palette.coffeeCream, fontWeight: '800', letterSpacing: 1.3 },
  brandRule: { height: 4, width: 54, borderRadius: 3, backgroundColor: palette.orange },
  heroDescription: { fontSize: typography.label, lineHeight: 21, color: '#FFEDE4' },
  greeting: { fontSize: typography.body, color: palette.coffeeCream, fontWeight: '600' },
  heroTitle: { fontSize: typography.heading, color: palette.white, fontWeight: '800', lineHeight: 29 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  chip: { borderRadius: radii.pill, borderWidth: 1, borderColor: '#E4BBAF', paddingHorizontal: spacing.sm, paddingVertical: 6 },
  chipText: { color: palette.white, fontSize: typography.caption, fontWeight: '700' },
  section: { gap: spacing.sm },
  sectionHeadingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  sectionHeadingText: { flex: 1, minWidth: 0, gap: spacing.xs },
  viewAll: { minHeight: controls.minTouch, paddingHorizontal: spacing.xs, justifyContent: 'center' },
  viewAllLabel: { color: palette.burgundy, fontSize: typography.label, fontWeight: '800' },
  sectionTitle: { fontSize: typography.section, fontWeight: '800', color: palette.burgundy },
  sectionSubtitle: { fontSize: typography.label, color: palette.textSecondary, marginTop: -spacing.xs },
  grid: { width: '100%', rowGap: 12 },
  gridRow: { width: '100%', flexDirection: 'row', columnGap: GRID_GAP, alignItems: 'stretch' },
  gridColumn: { flex: 1, minWidth: 0 },
  workTile: {
    width: '100%', minHeight: 108, paddingHorizontal: 6, paddingTop: 9, paddingBottom: 9,
    borderWidth: 1, borderColor: palette.border, borderRadius: 15,
    backgroundColor: palette.white, alignItems: 'center', justifyContent: 'flex-start',
  },
  tileTop: { width: '100%', height: 44, alignItems: 'center', justifyContent: 'center' },
  tileIcon: { width: 44, height: 44, borderRadius: 13, backgroundColor: palette.coffeeCream, alignItems: 'center', justifyContent: 'center' },
  tileChevron: { position: 'absolute', right: 0, top: 8, color: palette.burgundy, fontSize: 15, fontWeight: '800' },
  tileTitleArea: { width: '100%', minHeight: 28, marginTop: 5, alignItems: 'center', justifyContent: 'center' },
  tileTitle: { width: '100%', fontSize: 12, lineHeight: 15, color: palette.text, fontWeight: '800', textAlign: 'center' },
  tileDescription: { width: '100%', marginTop: 2, fontSize: 12, lineHeight: 16, color: palette.textSecondary, textAlign: 'center' },
  notice: { gap: spacing.sm },
  noticeTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, flexWrap: 'wrap' },
  noticeTitle: { color: palette.text, fontSize: typography.body, fontWeight: '700', flexShrink: 1 },
  description: { fontSize: 12, color: palette.textSecondary, lineHeight: 17 },
  suggestionTile: {
    width: '100%', minHeight: 108, paddingHorizontal: 5, paddingTop: 10, paddingBottom: 10,
    borderWidth: 1, borderColor: palette.border, borderRadius: 15,
    backgroundColor: palette.white, alignItems: 'center', justifyContent: 'flex-start',
  },
  suggestionIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: palette.coffeeCream, alignItems: 'center', justifyContent: 'center' },
  suggestionTitle: { width: '100%', marginTop: 5, fontSize: 12, lineHeight: 16, color: palette.burgundy, fontWeight: '800', textAlign: 'center' },
  suggestionDescription: { width: '100%', marginTop: 2, fontSize: 12, lineHeight: 16, color: palette.textSecondary, textAlign: 'center' },
  pressed: { opacity: 0.74 },
  inactive: { opacity: 0.5 },
  footerNote: { color: palette.textSecondary, fontSize: typography.caption, lineHeight: 19 },
});
