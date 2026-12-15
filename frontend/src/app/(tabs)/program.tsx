import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, FONTS, RADIUS, SPACING } from '../../constants/theme';
import { IconButton } from '../../components/ui/IconButton';
import { PillSelector, type PillOption } from '../../components/ui/PillSelector';
import { deletePlan, generatePlan, getActivePlan, getRecommendedSplit } from '../../api/plans';
import type { PlanDay, SplitOptionValue, SplitRecommendation, WorkoutPlan } from '../../types/Schema';

const WEEK_COUNTS = [2, 4, 6, 8];
const SPLIT_OPTIONS: PillOption<SplitOptionValue>[] = [
  { label: 'Auto (Best Fit)', value: 'auto', icon: 'sparkles' },
  { label: '4-Day Targeted', value: 'body_part_4day', icon: 'grid' },
  { label: '5-Day PHUL', value: 'phul_hybrid', icon: 'flame' },
  { label: 'Arnold Split', value: 'antagonist_split', icon: 'flash' },
  { label: 'Upper / Lower', value: 'upper_lower', icon: 'swap-vertical' },
  { label: 'Push Pull Legs', value: 'ppl', icon: 'layers' },
  { label: 'Full Body', value: 'full_body', icon: 'body' },
];

const WEEKDAYS = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function ProgramScreen() {
  const router = useRouter();
  const [plan, setPlan] = useState<WorkoutPlan | null>(null);
  const [splitRec, setSplitRec] = useState<SplitRecommendation | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [showBuilder, setShowBuilder] = useState(false);

  const [weeks, setWeeks] = useState<number>(4);
  const [split, setSplit] = useState<SplitOptionValue>('auto');
  const [selectedWeek, setSelectedWeek] = useState<number>(1);
  const [expandedDayId, setExpandedDayId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadPlan = useCallback(async () => {
    try {
      const [active, rec] = await Promise.all([
        getActivePlan(),
        getRecommendedSplit().catch(() => null),
      ]);
      setPlan(active);
      setSplitRec(rec);
      if (active) {
        const nextUnfinished = active.days.find((d) => !d.completed);
        setSelectedWeek(nextUnfinished?.week_no ?? 1);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load plan');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadPlan();
    }, [loadPlan]),
  );

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    try {
      const created = await generatePlan({ weeks, split });
      setPlan(created);
      setSelectedWeek(1);
      setShowBuilder(false);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not build program');
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async () => {
    if (!plan) return;
    await deletePlan(plan.id);
    setPlan(null);
  };

  const launchDay = (day: PlanDay) => {
    router.push({
      pathname: '/workout/active',
      params: {
        minutes: String(day.target_minutes),
        planDayId: String(day.id),
        items: JSON.stringify(
          day.exercises.map((e) => ({
            exerciseId: e.exercise_id,
            name: e.exercise.name,
            muscleGroup: e.exercise.muscle_group,
            sets: e.sets,
            repsMin: e.reps_min,
            repsMax: e.reps_max,
            restSeconds: e.rest_seconds,
            suggestedWeight: e.target_weight ?? 0,
          })),
        ),
      },
    });
  };

  const weekNumbers = plan
    ? Array.from({ length: plan.weeks }, (_, i) => i + 1)
    : [];
  const daysForSelectedWeek =
    plan?.days.filter((d) => d.week_no === selectedWeek) ?? [];
  const completedCount = plan?.days.filter((d) => d.completed).length ?? 0;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topRow}>
          <View>
            <Text style={styles.kicker}>TRAINING SPLIT</Text>
            <Text style={styles.heading}>Program</Text>
          </View>
          <View style={styles.topActions}>
            <IconButton
              icon="time-outline"
              variant="secondary"
              size="sm"
              accessibilityLabel="Availability schedule"
              onPress={() => router.push('/availability')}
            />
            {plan && (
              <IconButton
                icon={showBuilder ? 'close' : 'add'}
                variant="outline"
                size="sm"
                accessibilityLabel={showBuilder ? 'Close builder' : 'New program'}
                onPress={() => setShowBuilder((v) => !v)}
              />
            )}
          </View>
        </View>

        {error && <Text style={styles.error}>{error}</Text>}

        {loading ? (
          <ActivityIndicator color={COLORS.acidLime} style={styles.loader} />
        ) : !plan || showBuilder ? (
          <View style={styles.builderCard}>
            <Text style={styles.builderTitle}>Create Split Program</Text>
            {splitRec && split === 'auto' && (
              <View style={styles.autoBanner}>
                <Ionicons name="sparkles" size={16} color={COLORS.acidLime} />
                <Text style={styles.autoText}>{splitRec.reason}</Text>
              </View>
            )}

            <Text style={styles.sectionLabel}>DURATION</Text>
            <View style={styles.chipRow}>
              {WEEK_COUNTS.map((w) => {
                const active = weeks === w;
                return (
                  <Pressable
                    key={w}
                    onPress={() => setWeeks(w)}
                    style={[styles.weekChip, active && styles.weekChipActive]}
                  >
                    <Text style={[styles.weekChipText, active && styles.weekChipTextActive]}>
                      {w} wks
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.sectionLabel}>SPLIT</Text>
            <PillSelector
              options={SPLIT_OPTIONS}
              selected={split}
              onSelect={setSplit}
              columns={2}
            />

            <Pressable
              onPress={() => void handleGenerate()}
              disabled={generating}
              style={({ pressed }) => [styles.buildBtn, pressed && styles.pressed]}
            >
              <Ionicons name="flash" size={20} color={COLORS.obsidianText} />
              <Text style={styles.buildBtnText}>
                {generating ? 'BUILDING...' : 'GENERATE PROGRAM'}
              </Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.summaryCard}>
              <View style={styles.summaryTop}>
                <View style={styles.summaryText}>
                  <Text style={styles.planName}>{plan.name}</Text>
                  <Text style={styles.planMeta}>
                    {plan.days_per_week} days/wk • {completedCount}/{plan.days.length} completed
                  </Text>
                </View>
                <IconButton
                  icon="trash-outline"
                  variant="danger"
                  size="sm"
                  accessibilityLabel="Delete active plan"
                  onPress={handleDelete}
                />
              </View>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.round(
                        (completedCount / Math.max(1, plan.days.length)) * 100,
                      )}%`,
                    },
                  ]}
                />
              </View>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.weekScroll}>
              <View style={styles.weekTabs}>
                {weekNumbers.map((w) => {
                  const active = w === selectedWeek;
                  const isDeload = plan.weeks >= 4 && w % 4 === 0;
                  return (
                    <Pressable
                      key={w}
                      onPress={() => setSelectedWeek(w)}
                      style={[styles.weekTab, active && styles.weekTabActive]}
                    >
                      <Text style={[styles.weekTabText, active && styles.weekTabTextActive]}>
                        Week {w}
                        {isDeload ? ' • Deload' : ''}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.dayList}>
              {daysForSelectedWeek.map((day) => {
                const isExpanded = expandedDayId === day.id;
                return (
                  <Pressable
                    key={day.id}
                    onPress={() => setExpandedDayId(isExpanded ? null : day.id)}
                    style={[styles.dayCard, day.completed && styles.dayCardDone]}
                  >
                    <View style={styles.dayTop}>
                      <View style={styles.dayInfo}>
                        <View style={styles.dayBadges}>
                          <Text style={styles.dayLabel}>
                            {WEEKDAYS[day.day_no] ?? `Day ${day.day_no}`}
                          </Text>
                          {day.is_deload && (
                            <View style={styles.deloadPill}>
                              <Text style={styles.deloadText}>DELOAD</Text>
                            </View>
                          )}
                          {day.completed && (
                            <Ionicons name="checkmark-circle" size={16} color={COLORS.acidLime} />
                          )}
                        </View>
                        <Text style={styles.dayFocus}>
                          {day.focus.replace(/_/g, ' ').toUpperCase()}
                        </Text>
                        <Text style={styles.dayMeta}>
                          {day.target_minutes} min • {day.exercises.length} exercises
                        </Text>
                      </View>
                      <IconButton
                        icon={day.completed ? 'refresh' : 'play'}
                        variant={day.completed ? 'secondary' : 'primary'}
                        size="md"
                        accessibilityLabel={`Start ${day.focus} workout`}
                        onPress={() => launchDay(day)}
                      />
                    </View>

                    {isExpanded && (
                      <View style={styles.exPreviewList}>
                        {day.exercises.map((ex) => (
                          <Text key={ex.id} style={styles.exPreviewText}>
                            • {ex.exercise.name} ({ex.sets}×{ex.reps_min}–{ex.reps_max})
                          </Text>
                        ))}
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.obsidian },
  content: { padding: SPACING.lg, gap: SPACING.lg, paddingBottom: SPACING.xl },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.xs,
  },
  kicker: {
    color: COLORS.acidLime,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.4,
  },
  heading: { color: COLORS.chalk, fontSize: 28, fontFamily: FONTS.heading },
  topActions: { flexDirection: 'row', gap: SPACING.sm },
  error: { color: COLORS.danger, fontSize: 13, fontFamily: FONTS.bodyMedium },
  loader: { marginTop: SPACING.xl },
  builderCard: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  builderTitle: { color: COLORS.chalk, fontSize: 22, fontFamily: FONTS.headingSemi },
  autoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
  },
  autoText: { flex: 1, color: COLORS.chalk, fontSize: 12, fontFamily: FONTS.bodyMedium },
  sectionLabel: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.2,
  },
  chipRow: { flexDirection: 'row', gap: SPACING.sm },
  weekChip: {
    flex: 1,
    minHeight: 48,
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekChipActive: { backgroundColor: COLORS.acidLime },
  weekChipText: { color: COLORS.chalk, fontSize: 14, fontFamily: FONTS.bodyBold },
  weekChipTextActive: { color: COLORS.obsidianText },
  buildBtn: {
    minHeight: 58,
    backgroundColor: COLORS.acidLime,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  buildBtnText: {
    color: COLORS.obsidianText,
    fontSize: 15,
    fontFamily: FONTS.heading,
    letterSpacing: 1,
  },
  pressed: { opacity: 0.85 },
  summaryCard: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  summaryText: { flex: 1, gap: 2 },
  planName: { color: COLORS.chalk, fontSize: 19, fontFamily: FONTS.headingSemi },
  planMeta: { color: COLORS.concrete, fontSize: 13, fontFamily: FONTS.bodyMedium },
  progressTrack: {
    height: 8,
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.pill,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: COLORS.acidLime },
  weekScroll: { marginHorizontal: -SPACING.lg, paddingHorizontal: SPACING.lg },
  weekTabs: { flexDirection: 'row', gap: SPACING.sm, paddingRight: SPACING.xl },
  weekTab: {
    minHeight: 42,
    paddingHorizontal: 16,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.deepMoss,
    justifyContent: 'center',
  },
  weekTabActive: { backgroundColor: COLORS.acidLime },
  weekTabText: { color: COLORS.chalk, fontSize: 13, fontFamily: FONTS.bodyBold },
  weekTabTextActive: { color: COLORS.obsidianText },
  dayList: { gap: SPACING.md },
  dayCard: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  dayCardDone: { opacity: 0.72, borderWidth: 1, borderColor: 'rgba(181, 211, 52, 0.3)' },
  dayTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  dayInfo: { flex: 1, gap: 3 },
  dayBadges: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dayLabel: {
    color: COLORS.acidLime,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1,
  },
  deloadPill: {
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  deloadText: { color: COLORS.concrete, fontSize: 10, fontFamily: FONTS.bodyBold },
  dayFocus: { color: COLORS.chalk, fontSize: 18, fontFamily: FONTS.headingSemi },
  dayMeta: { color: COLORS.concrete, fontSize: 13, fontFamily: FONTS.body },
  exPreviewList: {
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(236, 237, 232, 0.08)',
    paddingTop: SPACING.sm,
    marginTop: SPACING.xs,
  },
  exPreviewText: { color: COLORS.chalk, fontSize: 13, fontFamily: FONTS.body },
});
