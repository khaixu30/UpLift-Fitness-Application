import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SPACING } from '../../constants/theme';
import type { GenerateWorkoutResponse } from '../../api/workouts';

interface FinalWorkoutSectionProps {
  data: GenerateWorkoutResponse;
  isComplete: boolean;
  onOpenPreview: () => void;
  onStartWorkout: () => void;
}

export function FinalWorkoutSection({
  data,
  isComplete,
  onOpenPreview,
  onStartWorkout,
}: FinalWorkoutSectionProps) {
  const items = data.items ?? [];
  const remainingMinutes = Math.max(0, data.minutes - data.total_minutes);

  return (
    <View style={[styles.card, isComplete && styles.cardComplete]}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <Text style={styles.kicker}>SECTION E • OPTIMIZED WORKOUT</Text>
          <Text style={styles.title}>Final DP Solution</Text>
        </View>
        {!isComplete && (
          <View style={styles.pendingTag}>
            <Text style={styles.pendingTagText}>BACKEND RESULT</Text>
          </View>
        )}
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>TOTAL BENEFIT</Text>
          <Text style={[styles.statVal, styles.limeText]}>{data.dp_score ?? 0} pts</Text>
          {data.greedy_score !== undefined && (
            <Text style={styles.statSub}>Greedy: {data.greedy_score} pts</Text>
          )}
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>DURATION</Text>
          <Text style={styles.statVal}>
            {data.total_minutes} / {data.minutes}m
          </Text>
          <Text style={styles.statSub}>{remainingMinutes}m remaining</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>EXERCISES</Text>
          <Text style={styles.statVal}>{items.length}</Text>
          <Text style={styles.statSub}>1 per pattern</Text>
        </View>
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            No exercises fit within {data.minutes} minutes with current constraints. Try increasing
            available time.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {items.map((item, idx) => (
            <View key={`${item.exercise.id}-${idx}`} style={styles.exRow}>
              <View style={styles.idxBox}>
                <Text style={styles.idxText}>{idx + 1}</Text>
              </View>
              <View style={styles.exInfo}>
                <Text style={styles.exName}>{item.exercise.name}</Text>
                <Text style={styles.exRx}>
                  {item.sets} sets × {item.reps_min}–{item.reps_max} reps • {item.rest_seconds}s rest •{' '}
                  {item.exercise.minutes}m
                </Text>
              </View>
              <View style={styles.exRight}>
                <Text style={styles.exScore}>+{item.value}</Text>
                <Text style={styles.exPattern}>{item.exercise.pattern.replace(/_/g, ' ')}</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {items.length > 0 && (
        <View style={styles.ctaRow}>
          <Pressable
            onPress={onOpenPreview}
            style={({ pressed }) => [styles.previewBtn, pressed && styles.pressed]}
          >
            <Ionicons name="document-text-outline" size={18} color={COLORS.chalk} />
            <Text style={styles.previewBtnText}>Workout Preview</Text>
          </Pressable>
          <Pressable
            onPress={onStartWorkout}
            style={({ pressed }) => [styles.startBtn, pressed && styles.pressed]}
          >
            <Ionicons name="play" size={18} color={COLORS.obsidianText} />
            <Text style={styles.startBtnText}>START WORKOUT</Text>
          </Pressable>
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
  cardComplete: {
    borderWidth: 1,
    borderColor: COLORS.acidLime,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  pendingTag: {
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pendingTagText: {
    color: COLORS.concrete,
    fontSize: 10,
    fontFamily: FONTS.bodyBold,
  },
  statsRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.sm,
    padding: 10,
    gap: 2,
  },
  statLabel: {
    color: COLORS.concrete,
    fontSize: 9,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 0.8,
  },
  statVal: {
    color: COLORS.chalk,
    fontSize: 18,
    fontFamily: FONTS.headingSemi,
    fontVariant: ['tabular-nums'],
  },
  limeText: {
    color: COLORS.acidLime,
  },
  statSub: {
    color: COLORS.concrete,
    fontSize: 10,
    fontFamily: FONTS.bodyMedium,
    fontVariant: ['tabular-nums'],
  },
  emptyBox: {
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.sm,
    padding: SPACING.md,
  },
  emptyText: {
    color: COLORS.concrete,
    fontSize: 13,
    fontFamily: FONTS.body,
    lineHeight: 19,
  },
  list: {
    gap: SPACING.xs,
  },
  exRow: {
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.sm,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  idxBox: {
    width: 28,
    height: 28,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.deepMoss,
    alignItems: 'center',
    justifyContent: 'center',
  },
  idxText: {
    color: COLORS.acidLime,
    fontSize: 12,
    fontFamily: FONTS.bodyBold,
  },
  exInfo: {
    flex: 1,
    gap: 2,
  },
  exName: {
    color: COLORS.chalk,
    fontSize: 14,
    fontFamily: FONTS.bodyBold,
  },
  exRx: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.bodyMedium,
    fontVariant: ['tabular-nums'],
  },
  exRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  exScore: {
    color: COLORS.acidLime,
    fontSize: 13,
    fontFamily: FONTS.bodyBold,
    fontVariant: ['tabular-nums'],
  },
  exPattern: {
    color: COLORS.concrete,
    fontSize: 10,
    fontFamily: FONTS.body,
    textTransform: 'capitalize',
  },
  ctaRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: 4,
  },
  previewBtn: {
    flex: 1,
    minHeight: 50,
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  previewBtnText: {
    color: COLORS.chalk,
    fontSize: 13,
    fontFamily: FONTS.bodyBold,
  },
  startBtn: {
    flex: 1.2,
    minHeight: 50,
    backgroundColor: COLORS.acidLime,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  startBtnText: {
    color: COLORS.obsidianText,
    fontSize: 13,
    fontFamily: FONTS.heading,
    letterSpacing: 0.9,
  },
  pressed: { opacity: 0.85 },
});
