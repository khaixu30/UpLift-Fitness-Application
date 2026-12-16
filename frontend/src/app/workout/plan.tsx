import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, FONTS, RADIUS, SPACING } from '../../constants/theme';
import { IconButton } from '../../components/ui/IconButton';
import { generateWorkout, type GenerateWorkoutResponse } from '../../api/workouts';
import { saveRoutine } from '../../api/routine-stats';
import type { Equipment, GoalCode, Level } from '../../types/Schema';

function formatLabel(value?: string): string {
  if (!value) return 'Workout';
  return value.replace(/_/g, ' ').toUpperCase();
}

export default function PlanScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    minutes?: string;
    focus?: string;
    routineId?: string;
    goal?: string;
    secondaryGoal?: string;
    equipment?: string;
    level?: string;
  }>();

  const minutes = Number(params.minutes) || 30;
  const focus = params.focus;
  const routineId = params.routineId ? Number(params.routineId) : undefined;
  const goalOverride = params.goal as GoalCode | undefined;
  const secondaryGoalOverride =
    params.secondaryGoal !== undefined
      ? (params.secondaryGoal ? (params.secondaryGoal as GoalCode) : null)
      : undefined;
  const equipmentOverride = params.equipment as Equipment | undefined;
  const levelOverride = params.level as Level | undefined;

  const [data, setData] = useState<GenerateWorkoutResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [savingRoutine, setSavingRoutine] = useState(false);

  const fetchPlan = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    setErrorMsg(null);
    setSavedNotice(false);
    try {
      const res = await generateWorkout({
        minutes,
        focus,
        routine_id: routineId,
        goal: goalOverride,
        secondary_goal: secondaryGoalOverride,
        equipment: equipmentOverride,
        level: levelOverride,
      });
      setData(res);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load workout plan.');
    } finally {
      setLoading(false);
    }
  }, [minutes, focus, routineId, goalOverride, secondaryGoalOverride, equipmentOverride, levelOverride]);

  useEffect(() => {
    let active = true;
    generateWorkout({
      minutes,
      focus,
      routine_id: routineId,
      goal: goalOverride,
      secondary_goal: secondaryGoalOverride,
      equipment: equipmentOverride,
      level: levelOverride,
    })
      .then((res) => {
        if (!active) return;
        setData(res);
        setErrorMsg(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Could not load workout plan.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [minutes, focus, routineId, goalOverride, secondaryGoalOverride, equipmentOverride, levelOverride]);

  const activeItems = data?.items ?? [];
  const activeMinutes = data?.total_minutes ?? 0;

  const handleSaveRoutine = async () => {
    if (!activeItems.length || savingRoutine || savedNotice) return;
    setSavingRoutine(true);
    try {
      const focusName = data?.resolved_focus ?? focus ?? 'Split';
      await saveRoutine({
        name: `${focusName.replace(/_/g, ' ')} ${minutes}m`,
        exercise_ids: activeItems.map((i) => i.exercise.id),
      });
      setSavedNotice(true);
    } finally {
      setSavingRoutine(false);
    }
  };

  const handleStartWorkout = () => {
    if (!activeItems.length) return;
    router.push({
      pathname: '/workout/active',
      params: {
        minutes: String(minutes),
        ...(data?.plan_day_id ? { planDayId: String(data.plan_day_id) } : {}),
        items: JSON.stringify(
          activeItems.map((p) => ({
            exerciseId: p.exercise.id,
            name: p.exercise.name,
            muscleGroup: p.exercise.muscle_group,
            sets: p.sets,
            repsMin: p.reps_min,
            repsMax: p.reps_max,
            restSeconds: p.rest_seconds,
            suggestedWeight: p.target_weight,
          })),
        ),
      },
    });
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.navRow}>
          <IconButton
            icon="arrow-back"
            variant="secondary"
            size="sm"
            accessibilityLabel="Back"
            onPress={() => router.back()}
          />
          <Text style={styles.kicker}>
            {data?.split_label ? data.split_label.toUpperCase() : 'TODAY’S SESSION'}
          </Text>
          <IconButton
            icon="refresh"
            variant="secondary"
            size="sm"
            accessibilityLabel="Regenerate workout"
            onPress={() => void fetchPlan()}
          />
        </View>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator color={COLORS.acidLime} size="large" />
          </View>
        ) : errorMsg ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Couldn&apos;t build session</Text>
            <Text style={styles.emptySub}>{errorMsg}</Text>
          </View>
        ) : (
          <>
            <View style={styles.headerCard}>
              <Text style={styles.heading}>
                {formatLabel(data?.resolved_focus ?? focus)}
              </Text>
              <Text style={styles.metaText}>
                {activeMinutes} min • {activeItems.length} exercises
              </Text>
              {data?.split_reason && (
                <Text style={styles.splitReason}>{data.split_reason}</Text>
              )}
              {!routineId && data && (
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/workout/engine',
                      params: {
                        minutes: String(minutes),
                        ...(focus ? { focus } : {}),
                      },
                    })
                  }
                  style={({ pressed }) => [styles.engineRow, pressed && styles.pressed]}
                >
                  <Ionicons name="analytics-outline" size={16} color={COLORS.acidLime} />
                  <Text style={styles.engineRowText}>Explore Workout Engine (DP Trace)</Text>
                  <Ionicons name="chevron-forward" size={16} color={COLORS.concrete} />
                </Pressable>
              )}
            </View>

            {activeItems.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No exercise fits {minutes} min</Text>
                <Text style={styles.emptySub}>Go back and choose a longer duration.</Text>
              </View>
            ) : (
              <View style={styles.list}>
                {activeItems.map((item, index) => (
                  <View key={`${item.exercise.id}-${index}`} style={styles.exCard}>
                    <View style={styles.indexPill}>
                      <Text style={styles.indexText}>{index + 1}</Text>
                    </View>
                    <View style={styles.exInfo}>
                      <Text style={styles.exName}>{item.exercise.name}</Text>
                      <Text style={styles.exRx}>
                        {item.sets} sets × {item.reps_min}–{item.reps_max} reps •{' '}
                        {item.rest_seconds}s rest
                      </Text>
                    </View>
                    <Text style={styles.exMuscle}>
                      {item.exercise.muscle_group.replace(/_/g, ' ')}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {savedNotice && (
              <View style={styles.noticePill}>
                <Ionicons name="checkmark-circle" size={16} color={COLORS.acidLime} />
                <Text style={styles.noticeText}>Saved to routines</Text>
              </View>
            )}
          </>
        )}
      </ScrollView>

      {activeItems.length > 0 && (
        <View style={styles.footer}>
          {!routineId && (
            <IconButton
              icon={savedNotice ? 'bookmark' : 'bookmark-outline'}
              variant={savedNotice ? 'outline' : 'secondary'}
              size="lg"
              loading={savingRoutine}
              accessibilityLabel="Save as routine"
              onPress={() => void handleSaveRoutine()}
            />
          )}
          <Pressable
            onPress={handleStartWorkout}
            style={({ pressed }) => [styles.startBtn, pressed && styles.pressed]}
          >
            <Ionicons name="play" size={22} color={COLORS.obsidianText} />
            <Text style={styles.startBtnText}>START WORKOUT</Text>
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
    justifyContent: 'space-between',
  },
  content: { padding: SPACING.lg, gap: SPACING.lg, paddingBottom: SPACING.xl },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  kicker: {
    color: COLORS.acidLime,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.3,
  },
  centerBox: { paddingVertical: SPACING.xl, alignItems: 'center' },
  headerCard: {
    gap: 4,
  },
  heading: { color: COLORS.chalk, fontSize: 30, fontFamily: FONTS.heading },
  metaText: {
    color: COLORS.acidLime,
    fontSize: 14,
    fontFamily: FONTS.bodyBold,
    fontVariant: ['tabular-nums'],
  },
  splitReason: {
    color: COLORS.concrete,
    fontSize: 13,
    fontFamily: FONTS.body,
    marginTop: 2,
  },
  engineRow: {
    marginTop: SPACING.sm,
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  engineRowText: {
    flex: 1,
    color: COLORS.acidLime,
    fontSize: 13,
    fontFamily: FONTS.bodyBold,
  },
  emptyCard: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  emptyTitle: { color: COLORS.chalk, fontSize: 18, fontFamily: FONTS.headingSemi },
  emptySub: { color: COLORS.concrete, fontSize: 14, fontFamily: FONTS.body, lineHeight: 20 },
  list: { gap: SPACING.sm },
  exCard: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  indexPill: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indexText: {
    color: COLORS.acidLime,
    fontSize: 14,
    fontFamily: FONTS.bodyBold,
  },
  exInfo: { flex: 1, gap: 3 },
  exName: { color: COLORS.chalk, fontSize: 16, fontFamily: FONTS.bodyBold },
  exRx: {
    color: COLORS.concrete,
    fontSize: 13,
    fontFamily: FONTS.bodyMedium,
    fontVariant: ['tabular-nums'],
  },
  exMuscle: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    textTransform: 'uppercase',
  },
  noticePill: {
    backgroundColor: COLORS.deepMoss,
    borderWidth: 1,
    borderColor: COLORS.acidLime,
    borderRadius: RADIUS.md,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  noticeText: { color: COLORS.acidLime, fontSize: 13, fontFamily: FONTS.bodyBold },
  footer: {
    flexDirection: 'row',
    gap: SPACING.sm,
    padding: SPACING.lg,
    paddingTop: SPACING.sm,
    alignItems: 'center',
  },
  startBtn: {
    flex: 1,
    minHeight: 60,
    backgroundColor: COLORS.acidLime,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  startBtnText: {
    color: COLORS.obsidianText,
    fontSize: 16,
    fontFamily: FONTS.heading,
    letterSpacing: 1.2,
  },
  pressed: { opacity: 0.85 },
});
