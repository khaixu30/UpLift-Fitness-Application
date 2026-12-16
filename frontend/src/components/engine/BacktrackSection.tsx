import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SPACING } from '../../constants/theme';
import type { BacktrackTrailEntry } from '../../hooks/useEnginePlayback';

interface BacktrackSectionProps {
  bestTerminal: { k: number; w: number; score: number } | null;
  trail: BacktrackTrailEntry[];
  capacity: number;
}

export function BacktrackSection({
  bestTerminal,
  trail,
  capacity,
}: BacktrackSectionProps) {
  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <Text style={styles.kicker}>SECTION D • DECISION RECONSTRUCTION</Text>
          <Text style={styles.title}>Backtracking Path</Text>
        </View>
        {bestTerminal && (
          <View style={styles.originPill}>
            <Text style={styles.originText}>
              dp[{bestTerminal.k}][{bestTerminal.w}m] = {bestTerminal.score} pts
            </Text>
          </View>
        )}
      </View>

      {trail.length === 0 ? (
        <View style={styles.waitingBox}>
          <Ionicons name="git-branch-outline" size={16} color={COLORS.concrete} />
          <Text style={styles.waitingText}>
            Backtracking begins after all pattern groups complete DP evaluation. Step forward or
            jump to Backtrack to watch `choices[g][k][w]` unwind.
          </Text>
        </View>
      ) : (
        <View style={styles.timeline}>
          {trail.map((entry, idx) => {
            const isSelected = entry.kind === 'selected';
            const isLimit = entry.kind === 'item_limit';
            const isBest = entry.kind === 'find_best';
            const dotColor = isSelected || isBest
              ? COLORS.acidLime
              : isLimit
                ? COLORS.danger
                : COLORS.concrete;

            return (
              <View key={`${entry.step}-${idx}`} style={styles.stepRow}>
                <View style={styles.railCol}>
                  <View style={[styles.dot, { backgroundColor: dotColor }]} />
                  {idx < trail.length - 1 && <View style={styles.railLine} />}
                </View>

                <View
                  style={[
                    styles.stepBox,
                    isSelected && styles.stepBoxSelected,
                    isLimit && styles.stepBoxDanger,
                  ]}
                >
                  <View style={styles.stepTop}>
                    <Text style={[styles.stepTag, { color: dotColor }]}>
                      {isBest
                        ? 'OPTIMAL ORIGIN'
                        : isSelected
                          ? `GROUP ${(entry.groupIndex ?? 0) + 1} • SELECTED`
                          : isLimit
                            ? 'ITEM LIMIT REACHED'
                            : `GROUP ${(entry.groupIndex ?? 0) + 1} • SKIPPED`}
                    </Text>
                    <Text style={styles.coordText}>
                      {isSelected && entry.nextK !== undefined && entry.nextW !== undefined
                        ? `(k=${entry.k}, w=${entry.w}m) → (k=${entry.nextK}, w=${entry.nextW}m)`
                        : `(k=${entry.k}, w=${entry.w}/${capacity}m)`}
                    </Text>
                  </View>

                  {isSelected && entry.chosenItemName && (
                    <Text style={styles.chosenTitle}>{entry.chosenItemName}</Text>
                  )}

                  <Text style={styles.reasonText}>{entry.reason}</Text>
                </View>
              </View>
            );
          })}
        </View>
      )}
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
  originPill: {
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: COLORS.acidLime,
  },
  originText: {
    color: COLORS.acidLime,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    fontVariant: ['tabular-nums'],
  },
  waitingBox: {
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.sm,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
  waitingText: {
    color: COLORS.concrete,
    fontSize: 12,
    fontFamily: FONTS.body,
    lineHeight: 18,
    flex: 1,
  },
  timeline: {
    gap: 2,
  },
  stepRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  railCol: {
    width: 14,
    alignItems: 'center',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 12,
  },
  railLine: {
    width: 2,
    flex: 1,
    backgroundColor: COLORS.obsidian,
    marginTop: 2,
  },
  stepBox: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.sm,
    padding: 10,
    gap: 4,
    marginBottom: 6,
  },
  stepBoxSelected: {
    borderWidth: 1,
    borderColor: 'rgba(181, 211, 52, 0.5)',
  },
  stepBoxDanger: {
    borderWidth: 1,
    borderColor: 'rgba(224, 96, 85, 0.4)',
  },
  stepTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 4,
  },
  stepTag: {
    fontSize: 10,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 0.8,
  },
  coordText: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.bodySemi,
    fontVariant: ['tabular-nums'],
  },
  chosenTitle: {
    color: COLORS.chalk,
    fontSize: 14,
    fontFamily: FONTS.bodyBold,
  },
  reasonText: {
    color: COLORS.concrete,
    fontSize: 12,
    fontFamily: FONTS.body,
    lineHeight: 17,
  },
});
