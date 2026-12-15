import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
import { getMyStats, getRoutines } from '../../api/routine-stats';
import { getActivePlan, getRecommendedSplit } from '../../api/plans';
import { useAuth } from '../../context/AuthContext';
import { useOfflineQueue } from '../../hooks/useOfflineQueue';
import type { PlanDay, Routine, SplitRecommendation, WorkoutPlan } from '../../types/Schema';

function formatFocus(focus: string): string {
  return focus.replace(/_/g, ' ').toUpperCase();
}

export default function HomeScreen() {
  const router = useRouter();
  const { profile, refreshProfile } = useAuth();
  const { pendingCount, flushQueue, isFlushing } = useOfflineQueue();

  const [routines, setRoutines] = useState<Routine[]>([]);
  const [activePlan, setActivePlan] = useState<WorkoutPlan | null>(null);
  const [splitRec, setSplitRec] = useState<SplitRecommendation | null>(null);
  const [streakDays, setStreakDays] = useState(0);
  const [weeklyMinutes, setWeeklyMinutes] = useState(0);
  const [weeklyTarget, setWeeklyTarget] = useState(90);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const [prof, stats, saved, plan, rec] = await Promise.all([
            refreshProfile().catch(() => profile),
            getMyStats(),
            getRoutines().catch(() => []),
            getActivePlan().catch(() => null),
            getRecommendedSplit().catch(() => null),
          ]);
          if (!active) return;
          setRoutines(saved);
          setActivePlan(plan);
          setSplitRec(rec);
          setStreakDays(stats.streak_days);
          setWeeklyMinutes(stats.weekly_minutes);
          const fallbackTarget = prof ? prof.default_minutes * prof.days_per_week : 90;
          setWeeklyTarget(stats.weekly_target ?? fallbackTarget);
        } catch {
          // keep last loaded state if offline
        } finally {
          if (active) setLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, [profile, refreshProfile]),
  );

  const defaultMinutes = profile?.default_minutes ?? 30;
  const progressRatio = Math.min(1, weeklyMinutes / Math.max(1, weeklyTarget));
  const nextDay: PlanDay | undefined = activePlan?.days.find((d) => !d.completed);

  const startNextPlanDay = () => {
    if (!nextDay) return;
    router.push({
      pathname: '/workout/active',
      params: {
        minutes: String(nextDay.target_minutes),
        planDayId: String(nextDay.id),
        items: JSON.stringify(
          nextDay.exercises.map((e) => ({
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

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <Image
              source={require('../../../assets/images/logo_dark_mode.png')}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={styles.brandTitle}>UPLIFT</Text>
          </View>

          <View style={styles.topActions}>
            {pendingCount > 0 && (
              <Pressable
                onPress={() => void flushQueue()}
                style={styles.syncBadge}
                accessibilityLabel="Sync pending workouts"
              >
                <Ionicons
                  name={isFlushing ? 'sync' : 'cloud-upload-outline'}
                  size={15}
                  color={COLORS.obsidianText}
                />
                <Text style={styles.syncText}>{pendingCount}</Text>
              </Pressable>
            )}
            <View style={styles.streakBadge}>
              <Ionicons name="flame" size={14} color={COLORS.acidLime} />
              <Text style={styles.streakText}>{streakDays}d</Text>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardLabel}>THIS WEEK</Text>
            <Text style={styles.cardSub}>
              {weeklyMinutes} / {weeklyTarget} min
            </Text>
          </View>
          {loading ? (
            <ActivityIndicator color={COLORS.acidLime} />
          ) : (
            <View style={styles.progressTrack}>
              <View
                style={[styles.progressFill, { width: `${Math.round(progressRatio * 100)}%` }]}
              />
            </View>
          )}
        </View>

        {nextDay ? (
          <View style={styles.heroCard}>
            <Text style={styles.heroKicker}>
              UP NEXT • WEEK {nextDay.week_no}
              {nextDay.is_deload ? ' • DELOAD' : ''}
            </Text>
            <Text style={styles.heroTitle}>{formatFocus(nextDay.focus)}</Text>
            <Text style={styles.heroSub}>
              {nextDay.target_minutes} min • {nextDay.exercises.length} exercises
            </Text>
            <Pressable
              onPress={startNextPlanDay}
              style={({ pressed }) => [styles.heroBtn, pressed && styles.pressed]}
            >
              <Ionicons name="play" size={20} color={COLORS.obsidianText} />
              <Text style={styles.heroBtnText}>START SESSION</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.heroCard}>
            <Text style={styles.heroKicker}>
              {splitRec ? splitRec.label.toUpperCase() : 'SMART SPLIT'}
            </Text>
            <Text style={styles.heroTitle}>Today&apos;s Workout</Text>
            <Text style={styles.heroSub}>
              {defaultMinutes}m split-aligned session tailored to your recovery
            </Text>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/workout/plan',
                  params: { minutes: String(defaultMinutes) },
                })
              }
              style={({ pressed }) => [styles.heroBtn, pressed && styles.pressed]}
            >
              <Ionicons name="flash" size={20} color={COLORS.obsidianText} />
              <Text style={styles.heroBtnText}>START TODAY&apos;S SPLIT</Text>
            </Pressable>
          </View>
        )}

        <Pressable
          onPress={() =>
            router.push({
              pathname: '/workout/generate',
              params: { initialMinutes: String(defaultMinutes) },
            })
          }
          style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}
        >
          <View style={styles.actionIcon}>
            <Ionicons name="options-outline" size={22} color={COLORS.acidLime} />
          </View>
          <View style={styles.actionInfo}>
            <Text style={styles.actionTitle}>Custom Session</Text>
            <Text style={styles.actionSub}>Choose time or target focus</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={COLORS.concrete} />
        </Pressable>

        {routines.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>SAVED ROUTINES</Text>
            <View style={styles.routineRow}>
              {routines.slice(0, 4).map((routine) => (
                <Pressable
                  key={routine.id}
                  onPress={() =>
                    router.push({
                      pathname: '/workout/plan',
                      params: {
                        minutes: String(defaultMinutes),
                        routineId: String(routine.id),
                      },
                    })
                  }
                  style={styles.routinePill}
                >
                  <Ionicons name="bookmark" size={14} color={COLORS.acidLime} />
                  <Text style={styles.routinePillText}>{routine.name}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.obsidian },
  content: { padding: SPACING.lg, gap: SPACING.lg, paddingBottom: SPACING.xl },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.xs,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  logo: { width: 32, height: 32 },
  brandTitle: {
    color: COLORS.chalk,
    fontSize: 22,
    fontFamily: FONTS.heading,
    letterSpacing: 2,
  },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  syncBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.acidLime,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  syncText: {
    color: COLORS.obsidianText,
    fontSize: 12,
    fontFamily: FONTS.bodyBold,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.deepMoss,
    borderColor: COLORS.acidLime,
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  streakText: {
    color: COLORS.acidLime,
    fontSize: 13,
    fontFamily: FONTS.bodyBold,
    fontVariant: ['tabular-nums'],
  },
  card: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardLabel: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.2,
  },
  cardSub: {
    color: COLORS.chalk,
    fontSize: 14,
    fontFamily: FONTS.bodyBold,
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 10,
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.acidLime,
    borderRadius: RADIUS.pill,
  },
  heroCard: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.lg,
    gap: SPACING.sm,
    borderWidth: 1,
    borderColor: 'rgba(181, 211, 52, 0.35)',
  },
  heroKicker: {
    color: COLORS.acidLime,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.3,
  },
  heroTitle: {
    color: COLORS.chalk,
    fontSize: 28,
    fontFamily: FONTS.heading,
  },
  heroSub: {
    color: COLORS.concrete,
    fontSize: 14,
    fontFamily: FONTS.body,
    lineHeight: 20,
    marginBottom: SPACING.xs,
  },
  heroBtn: {
    minHeight: 56,
    backgroundColor: COLORS.acidLime,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  heroBtnText: {
    color: COLORS.obsidianText,
    fontSize: 15,
    fontFamily: FONTS.heading,
    letterSpacing: 1.1,
  },
  actionRow: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  actionIcon: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionInfo: { flex: 1, gap: 2 },
  actionTitle: { color: COLORS.chalk, fontSize: 16, fontFamily: FONTS.bodyBold },
  actionSub: { color: COLORS.concrete, fontSize: 13, fontFamily: FONTS.body },
  pressed: { opacity: 0.85 },
  section: { gap: SPACING.sm },
  sectionLabel: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.2,
  },
  routineRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  routinePill: {
    minHeight: 44,
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  routinePillText: {
    color: COLORS.chalk,
    fontSize: 13,
    fontFamily: FONTS.bodySemi,
  },
});
