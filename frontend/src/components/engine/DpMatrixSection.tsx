import React, { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Rect } from 'react-native-svg';
import { COLORS, FONTS, RADIUS, SPACING } from '../../constants/theme';
import type { EngineSnapshot } from '../../hooks/useEnginePlayback';

const CELL_W = 36;
const CELL_H = 28;

interface DpMatrixSectionProps {
  snapshot: EngineSnapshot;
}

function formatPattern(pattern: string | null): string {
  if (!pattern) return '—';
  return pattern.replace(/_/g, ' ').toUpperCase();
}

export function DpMatrixSection({ snapshot }: DpMatrixSectionProps) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const [followActive, setFollowActive] = useState(true);
  const pulse = useSharedValue(1);

  const {
    dpTable,
    capacity,
    effectiveK,
    groups,
    activeGroupIndex,
    activePattern,
    activeEvent,
    comparison,
    focalCell,
    dependencyCell,
    updatedCells,
    rejectedCell,
    backtrackPathCells,
  } = snapshot;

  // Trigger subtle Reanimated scale pulse on active decision card when event changes
  const stepKey = activeEvent?.step ?? 0;
  useEffect(() => {
    pulse.value = withSequence(
      withTiming(1.015, { duration: 90 }),
      withTiming(1, { duration: 140 }),
    );
  }, [stepKey, pulse]);

  const cardPulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  // Auto-scroll numeric matrix to keep focal column w visible
  const focalW = focalCell?.w ?? null;
  useEffect(() => {
    if (!followActive || focalW === null || !scrollRef.current) return;
    const targetX = Math.max(0, focalW * CELL_W - 120);
    scrollRef.current.scrollTo({ x: targetX, animated: true });
  }, [followActive, focalW]);

  const maxDpVal = useMemo(() => {
    let m = 1;
    for (let k = 0; k < dpTable.length; k++) {
      const row = dpTable[k];
      for (let w = 0; w < row.length; w++) {
        if (row[w] > m) m = row[w];
      }
    }
    return m;
  }, [dpTable]);

  const updatedSet = useMemo(() => {
    const s = new Set<string>();
    for (const c of updatedCells) s.add(`${c.k}:${c.w}`);
    return s;
  }, [updatedCells]);

  const backtrackSet = useMemo(() => {
    const s = new Map<string, boolean>();
    for (const c of backtrackPathCells) {
      const key = `${c.k}:${c.w}`;
      s.set(key, Boolean(s.get(key)) || c.selected);
    }
    return s;
  }, [backtrackPathCells]);

  const cols = capacity + 1;
  const rows = effectiveK + 1;
  const svgW = Math.max(1, cols) * 10;
  const svgH = Math.max(1, rows) * 10;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <Text style={styles.kicker}>SECTION C • DYNAMIC PROGRAMMING</Text>
          <Text style={styles.title}>
            DP State Matrix dp[k][w]
          </Text>
        </View>
        <View style={styles.dimPill}>
          <Text style={styles.dimText}>
            G={groups.length} • K={effectiveK} • W={capacity}m
          </Text>
        </View>
      </View>

      {/* Dimension 1: Pattern Groups Strip */}
      {groups.length > 0 && (
        <View style={styles.groupBlock}>
          <View style={styles.groupMetaRow}>
            <Text style={styles.subLabel}>
              PATTERN GROUP DIMENSION (AT MOST 1 PER PATTERN)
            </Text>
            <Text style={styles.activePatternText}>
              {activeGroupIndex !== null
                ? `G${activeGroupIndex + 1}/${groups.length}: ${formatPattern(activePattern)}`
                : snapshot.phase === 'complete'
                  ? 'ALL GROUPS PROCESSED'
                  : 'READY'}
            </Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.groupStrip}>
              {groups.map((g) => {
                const isActive = activeGroupIndex === g.groupIndex;
                const isDone =
                  snapshot.phase === 'backtrack' ||
                  snapshot.phase === 'complete' ||
                  (activeGroupIndex !== null && g.groupIndex < activeGroupIndex);
                return (
                  <View
                    key={g.groupIndex}
                    style={[
                      styles.groupPill,
                      isDone && styles.groupPillDone,
                      isActive && styles.groupPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.groupPillText,
                        isDone && styles.groupPillTextDone,
                        isActive && styles.groupPillTextActive,
                      ]}
                    >
                      G{g.groupIndex + 1} {g.pattern.replace(/_/g, ' ')}
                    </Text>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </View>
      )}

      {/* Plain-English Explanation Banner */}
      <Animated.View style={[styles.explainBox, cardPulseStyle]}>
        <View style={styles.explainHeader}>
          <Text style={styles.eventTag}>
            {activeEvent ? activeEvent.type.replace(/_/g, ' ').toUpperCase() : 'READY'}
          </Text>
          {activeEvent && (
            <Text style={styles.stepNum}>
              Step {snapshot.currentStep + 1} / {Math.max(1, snapshot.totalSteps)}
            </Text>
          )}
        </View>
        <Text style={styles.explainText}>
          {activeEvent?.reason ?? 'Press Start to step through the Knapsack DP execution.'}
        </Text>
      </Animated.View>

      {/* Include vs Exclude Decision Inspector */}
      {comparison && (
        <View style={styles.comparePanel}>
          <View style={styles.compareRow}>
            <View
              style={[
                styles.compareSide,
                comparison.decision === 'exclude' && styles.compareSideWinnerMuted,
              ]}
            >
              <Text style={styles.compareSideLabel}>EXCLUDE (KEEP)</Text>
              <Text style={styles.compareFormula}>
                next[{comparison.k}][{comparison.w}]
              </Text>
              <Text style={styles.compareVal}>{comparison.excludeValue} pts</Text>
            </View>

            <View
              style={[
                styles.compareSide,
                comparison.decision === 'include' && styles.compareSideWinnerLime,
              ]}
            >
              <Text
                style={[
                  styles.compareSideLabel,
                  comparison.decision === 'include' && styles.limeText,
                ]}
              >
                INCLUDE CANDIDATE
              </Text>
              <Text style={styles.compareFormula}>
                dp[{comparison.prevK}][{comparison.prevW}] + {comparison.itemValue} ={' '}
                {comparison.prevDp} + {comparison.itemValue}
              </Text>
              <Text
                style={[
                  styles.compareVal,
                  comparison.decision === 'include' && styles.limeText,
                ]}
              >
                {comparison.includeValue} pts
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* Full-width SVG Overview Heatmap of dp[0..K][0..W] */}
      {effectiveK > 0 && capacity > 0 && (
        <View style={styles.overviewWrap}>
          <View style={styles.overviewHead}>
            <Text style={styles.subLabel}>FULL MATRIX HEATMAP (0–{capacity} MIN)</Text>
            <View style={styles.legendRow}>
              <LegendDot color={COLORS.acidLime} label="Active / Path" />
              <LegendDot color={COLORS.chalk} label="Source" />
              <LegendDot color={COLORS.danger} label="Exclude" />
            </View>
          </View>
          <View style={styles.svgFrame}>
            <Svg width="100%" height={Math.min(110, Math.max(48, rows * 14))} viewBox={`0 0 ${svgW} ${svgH}`} preserveAspectRatio="none">
              {dpTable.map((row, k) =>
                row.map((val, w) => {
                  const key = `${k}:${w}`;
                  const isFocal = focalCell?.k === k && focalCell?.w === w;
                  const isDep = dependencyCell?.k === k && dependencyCell?.w === w;
                  const isUpdated = updatedSet.has(key);
                  const isRejected = rejectedCell?.k === k && rejectedCell?.w === w;
                  const inBacktrack = backtrackSet.has(key);

                  let fill = COLORS.obsidian;
                  if (val > 0) {
                    const alpha = 0.15 + 0.55 * (val / maxDpVal);
                    fill = `rgba(181, 211, 52, ${alpha.toFixed(2)})`;
                  }
                  if (isUpdated || inBacktrack) fill = 'rgba(181, 211, 52, 0.85)';
                  if (isFocal) fill = COLORS.acidLime;
                  if (isRejected) fill = COLORS.danger;

                  return (
                    <Rect
                      key={key}
                      x={w * 10 + 0.5}
                      y={k * 10 + 0.5}
                      width={9}
                      height={9}
                      rx={1.5}
                      fill={fill}
                      stroke={isDep ? COLORS.chalk : 'none'}
                      strokeWidth={isDep ? 1.5 : 0}
                    />
                  );
                }),
              )}
            </Svg>
          </View>
        </View>
      )}

      {/* Numeric Scrollable Matrix dp[k][w] */}
      {effectiveK > 0 && capacity > 0 && (
        <View style={styles.matrixSection}>
          <View style={styles.matrixHeaderRow}>
            <Text style={styles.subLabel}>EXACT CELL VALUES dp[k][w]</Text>
            <Pressable
              onPress={() => setFollowActive((v) => !v)}
              style={[styles.followBtn, followActive && styles.followBtnActive]}
            >
              <Text style={[styles.followText, followActive && styles.followTextActive]}>
                {followActive ? 'Auto-Follow ON' : 'Auto-Follow OFF'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.matrixFrame}>
            {/* Sticky Row Header Column (k = 0 .. effectiveK) */}
            <View style={styles.stickyCol}>
              <View style={[styles.cornerCell, styles.headerCell]}>
                <Text style={styles.axisText}>k \ w</Text>
              </View>
              {dpTable.map((_, k) => (
                <View key={`k-${k}`} style={styles.kLabelCell}>
                  <Text style={styles.axisText}>{k} ex</Text>
                </View>
              ))}
            </View>

            {/* Horizontally Scrollable Capacity Columns */}
            <ScrollView
              ref={scrollRef}
              horizontal
              showsHorizontalScrollIndicator
            >
              <View>
                {/* Header w = 0..W */}
                <View style={styles.matrixRow}>
                  {Array.from({ length: cols }, (_, w) => {
                    const isFocalCol = focalCell?.w === w;
                    return (
                      <View
                        key={`wh-${w}`}
                        style={[styles.wHeaderCell, isFocalCol && styles.wHeaderCellActive]}
                      >
                        <Text
                          style={[
                            styles.wHeaderText,
                            isFocalCol && styles.wHeaderTextActive,
                          ]}
                        >
                          {w}m
                        </Text>
                      </View>
                    );
                  })}
                </View>

                {/* Data Rows k = 0..effectiveK */}
                {dpTable.map((row, k) => (
                  <View key={`row-${k}`} style={styles.matrixRow}>
                    {row.map((val, w) => {
                      const key = `${k}:${w}`;
                      const isFocal = focalCell?.k === k && focalCell?.w === w;
                      const isDep = dependencyCell?.k === k && dependencyCell?.w === w;
                      const isUpdated = updatedSet.has(key);
                      const isRejected = rejectedCell?.k === k && rejectedCell?.w === w;
                      const backtrackSelected = backtrackSet.get(key);
                      const inBacktrack = backtrackSelected !== undefined;

                      return (
                        <View
                          key={key}
                          style={[
                            styles.cell,
                            val > 0 && styles.cellPopulated,
                            isUpdated && styles.cellUpdated,
                            inBacktrack && styles.cellBacktrack,
                            isDep && styles.cellDep,
                            isRejected && styles.cellRejected,
                            isFocal && styles.cellFocal,
                          ]}
                        >
                          <Text
                            style={[
                              styles.cellText,
                              val > 0 && styles.cellTextPopulated,
                              isFocal && styles.cellTextFocal,
                              isRejected && styles.cellTextRejected,
                            ]}
                          >
                            {val}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        </View>
      )}
    </View>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  titleWrap: { gap: 2 },
  kicker: {
    color: COLORS.acidLime,
    fontSize: 10,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.2,
  },
  title: {
    color: COLORS.chalk,
    fontSize: 18,
    fontFamily: FONTS.headingSemi,
  },
  dimPill: {
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  dimText: {
    color: COLORS.chalk,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    fontVariant: ['tabular-nums'],
  },
  groupBlock: { gap: 6 },
  groupMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 4,
  },
  subLabel: {
    color: COLORS.concrete,
    fontSize: 10,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 0.9,
  },
  activePatternText: {
    color: COLORS.acidLime,
    fontSize: 10,
    fontFamily: FONTS.bodyBold,
  },
  groupStrip: {
    flexDirection: 'row',
    gap: 6,
  },
  groupPill: {
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  groupPillDone: {
    backgroundColor: 'rgba(181, 211, 52, 0.14)',
  },
  groupPillActive: {
    backgroundColor: COLORS.acidLime,
  },
  groupPillText: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.bodySemi,
    textTransform: 'capitalize',
  },
  groupPillTextDone: {
    color: COLORS.acidLime,
  },
  groupPillTextActive: {
    color: COLORS.obsidianText,
    fontFamily: FONTS.bodyBold,
  },
  explainBox: {
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.sm,
    padding: 12,
    gap: 4,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.acidLime,
  },
  explainHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eventTag: {
    color: COLORS.acidLime,
    fontSize: 10,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1,
  },
  stepNum: {
    color: COLORS.concrete,
    fontSize: 10,
    fontFamily: FONTS.bodyBold,
    fontVariant: ['tabular-nums'],
  },
  explainText: {
    color: COLORS.chalk,
    fontSize: 13,
    fontFamily: FONTS.bodyMedium,
    lineHeight: 19,
  },
  comparePanel: {
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.sm,
    padding: 8,
  },
  compareRow: {
    flexDirection: 'row',
    gap: 8,
  },
  compareSide: {
    flex: 1,
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.sm,
    padding: 10,
    gap: 2,
  },
  compareSideWinnerLime: {
    borderWidth: 1,
    borderColor: COLORS.acidLime,
  },
  compareSideWinnerMuted: {
    borderWidth: 1,
    borderColor: COLORS.danger,
  },
  compareSideLabel: {
    color: COLORS.concrete,
    fontSize: 9,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 0.8,
  },
  compareFormula: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.body,
    fontVariant: ['tabular-nums'],
  },
  compareVal: {
    color: COLORS.chalk,
    fontSize: 16,
    fontFamily: FONTS.headingSemi,
    fontVariant: ['tabular-nums'],
  },
  limeText: {
    color: COLORS.acidLime,
  },
  overviewWrap: {
    gap: 6,
  },
  overviewHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 2,
  },
  legendLabel: {
    color: COLORS.concrete,
    fontSize: 10,
    fontFamily: FONTS.bodyMedium,
  },
  svgFrame: {
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.sm,
    padding: 6,
  },
  matrixSection: {
    gap: 6,
  },
  matrixHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  followBtn: {
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  followBtnActive: {
    backgroundColor: 'rgba(181, 211, 52, 0.16)',
  },
  followText: {
    color: COLORS.concrete,
    fontSize: 10,
    fontFamily: FONTS.bodyBold,
  },
  followTextActive: {
    color: COLORS.acidLime,
  },
  matrixFrame: {
    flexDirection: 'row',
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
  },
  stickyCol: {
    borderRightWidth: 1,
    borderRightColor: COLORS.deepMoss,
    backgroundColor: COLORS.obsidian,
  },
  cornerCell: {
    width: 44,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCell: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.deepMoss,
  },
  kLabelCell: {
    width: 44,
    height: CELL_H,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(52, 58, 43, 0.45)',
  },
  axisText: {
    color: COLORS.concrete,
    fontSize: 10,
    fontFamily: FONTS.bodyBold,
    fontVariant: ['tabular-nums'],
  },
  matrixRow: {
    flexDirection: 'row',
  },
  wHeaderCell: {
    width: CELL_W,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.deepMoss,
    borderRightWidth: 1,
    borderRightColor: 'rgba(52, 58, 43, 0.35)',
  },
  wHeaderCellActive: {
    backgroundColor: 'rgba(181, 211, 52, 0.18)',
  },
  wHeaderText: {
    color: COLORS.concrete,
    fontSize: 10,
    fontFamily: FONTS.bodySemi,
    fontVariant: ['tabular-nums'],
  },
  wHeaderTextActive: {
    color: COLORS.acidLime,
    fontFamily: FONTS.bodyBold,
  },
  cell: {
    width: CELL_W,
    height: CELL_H,
    alignItems: 'center',
    justifyContent: 'center',
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(52, 58, 43, 0.35)',
  },
  cellPopulated: {
    backgroundColor: 'rgba(181, 211, 52, 0.08)',
  },
  cellUpdated: {
    backgroundColor: 'rgba(181, 211, 52, 0.25)',
  },
  cellBacktrack: {
    backgroundColor: 'rgba(181, 211, 52, 0.32)',
    borderWidth: 1,
    borderColor: COLORS.acidLime,
  },
  cellDep: {
    borderWidth: 1.5,
    borderColor: COLORS.chalk,
  },
  cellRejected: {
    backgroundColor: 'rgba(224, 96, 85, 0.24)',
    borderWidth: 1,
    borderColor: COLORS.danger,
  },
  cellFocal: {
    backgroundColor: COLORS.acidLime,
  },
  cellText: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.bodyMedium,
    fontVariant: ['tabular-nums'],
  },
  cellTextPopulated: {
    color: COLORS.chalk,
    fontFamily: FONTS.bodySemi,
  },
  cellTextFocal: {
    color: COLORS.obsidianText,
    fontFamily: FONTS.bodyBold,
  },
  cellTextRejected: {
    color: COLORS.chalk,
    fontFamily: FONTS.bodyBold,
  },
});
