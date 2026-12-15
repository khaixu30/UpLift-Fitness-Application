import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  BackHandler,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { COLORS, FONTS, RADIUS, SPACING } from '../../constants/theme';
import { useOfflineQueue } from '../../hooks/useOfflineQueue';
import { useRestBuzzer } from '../../utils/buzzer';
import type { SessionPayload, SessionSetInput } from '../../types/Schema';

interface WorkoutItemParam {
  exerciseId: number;
  name: string;
  muscleGroup: string;
  sets: number;
  repsMin: number;
  repsMax: number;
  restSeconds: number;
  suggestedWeight: number;
}

type Phase = 'set' | 'rest' | 'finish';

const EFFORT_SCALE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const RING_SIZE = 264;
const RING_STROKE = 14;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function generateUuidV4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function ActiveWorkoutScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    minutes?: string;
    planDayId?: string;
    items?: string;
  }>();

  const items: WorkoutItemParam[] = useMemo(() => {
    try {
      const parsed = params.items ? JSON.parse(params.items) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [params.items]);

  const planDayId = params.planDayId ? Number(params.planDayId) : null;
  const { enqueueOrSendSession } = useOfflineQueue();
  const { playWarning, playComplete } = useRestBuzzer();

  const [startedAt] = useState(() => new Date().toISOString());
  const [elapsedSec, setElapsedSec] = useState(0);

  const [phase, setPhase] = useState<Phase>('set');
  const [exerciseIdx, setExerciseIdx] = useState(0);
  const [setIdx, setSetIdx] = useState(0);

  const currentExercise = items[exerciseIdx] ?? items[0];

  const [reps, setReps] = useState<number>(() => items[0]?.repsMin ?? 10);
  const [weight, setWeight] = useState<number>(() => items[0]?.suggestedWeight ?? 0);
  const [completedSets, setCompletedSets] = useState<SessionSetInput[]>([]);

  // Rest timer state
  const [restTotal, setRestTotal] = useState(60);
  const [restRemainingMs, setRestRemainingMs] = useState(0);
  const [pendingNext, setPendingNext] = useState<{ exIdx: number; sIdx: number } | null>(null);

  const restEndRef = useRef<number>(0);
  const warnFiredRef = useRef(false);
  const endFiredRef = useRef(false);

  // Finish state
  const [effort, setEffort] = useState<number>(7);
  const [saving, setSaving] = useState(false);

  const totalSetsCount = useMemo(
    () => items.reduce((sum, item) => sum + Math.max(1, item.sets), 0),
    [items],
  );

  // Track total workout elapsed seconds
  useEffect(() => {
    const id = setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // Block Android hardware back button during non-skippable rest screen
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => phase === 'rest');
    return () => sub.remove();
  }, [phase]);

  const advanceToSet = useCallback(
    (nextExIdx: number, nextSetIdx: number) => {
      const nextItem = items[nextExIdx];
      setExerciseIdx(nextExIdx);
      setSetIdx(nextSetIdx);
      if (nextItem) {
        setReps(nextItem.repsMin);
        setWeight(nextItem.suggestedWeight);
      }
      setPendingNext(null);
      setPhase('set');
    },
    [items],
  );

  // High-frequency rest countdown for smooth ring fill and exact 15s/0s buzzers
  useEffect(() => {
    if (phase !== 'rest') return;

    const tick = setInterval(() => {
      const remMs = Math.max(0, restEndRef.current - Date.now());
      setRestRemainingMs(remMs);

      const remSec = Math.ceil(remMs / 1000);

      if (restTotal > 15 && remSec <= 15 && remSec > 0 && !warnFiredRef.current) {
        warnFiredRef.current = true;
        void playWarning();
      }

      if (remMs <= 0 && !endFiredRef.current) {
        endFiredRef.current = true;
        clearInterval(tick);
        void playComplete();
        const target = pendingNext;
        setTimeout(() => {
          if (target) {
            advanceToSet(target.exIdx, target.sIdx);
          } else {
            setPhase('finish');
          }
        }, 650);
      }
    }, 50);

    return () => clearInterval(tick);
  }, [phase, restTotal, pendingNext, playWarning, playComplete, advanceToSet]);

  if (!items.length || !currentExercise) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyTitle}>No exercises loaded</Text>
          <Pressable onPress={() => router.back()} style={styles.nextBtn}>
            <Text style={styles.nextBtnText}>GO BACK</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const totalSetsForExercise = Math.max(1, currentExercise.sets);
  const isLastSetOfExercise = setIdx + 1 >= totalSetsForExercise;
  const isLastExercise = exerciseIdx + 1 >= items.length;
  const isVeryLastSet = isLastSetOfExercise && isLastExercise;

  const handleNextSet = () => {
    const logged: SessionSetInput = {
      exercise_id: currentExercise.exerciseId,
      set_no: setIdx + 1,
      reps,
      weight,
    };
    setCompletedSets((prev) => [...prev, logged]);

    if (isVeryLastSet) {
      setPhase('finish');
      return;
    }

    const nextExIdx = isLastSetOfExercise ? exerciseIdx + 1 : exerciseIdx;
    const nextSetIdx = isLastSetOfExercise ? 0 : setIdx + 1;
    const durationSec = Math.max(5, currentExercise.restSeconds || 60);

    warnFiredRef.current = false;
    endFiredRef.current = false;
    restEndRef.current = Date.now() + durationSec * 1000;

    setRestTotal(durationSec);
    setRestRemainingMs(durationSec * 1000);
    setPendingNext({ exIdx: nextExIdx, sIdx: nextSetIdx });
    setPhase('rest');
  };

  const handleSaveSession = async () => {
    if (saving) return;
    setSaving(true);

    const payload: SessionPayload = {
      id: generateUuidV4(),
      plan_day_id: planDayId,
      started_at: startedAt,
      total_minutes: Math.max(1, Math.round(elapsedSec / 60)),
      effort_rating: effort,
      sets: completedSets,
    };

    try {
      await enqueueOrSendSession(payload);
    } finally {
      setSaving(false);
      router.replace('/(tabs)');
    }
  };

  const confirmExit = () => {
    Alert.alert('End Workout?', 'Your current progress will not be saved.', [
      { text: 'Keep Training', style: 'cancel' },
      { text: 'Exit', style: 'destructive', onPress: () => router.back() },
    ]);
  };

  if (phase === 'rest') {
    const progress =
      restTotal > 0 ? Math.min(1, Math.max(0, 1 - restRemainingMs / (restTotal * 1000))) : 1;
    const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progress);
    const remainingSec = Math.ceil(restRemainingMs / 1000);
    const isWarningWindow = restTotal > 15 && remainingSec <= 15;
    const upcomingExercise = pendingNext ? items[pendingNext.exIdx] : null;
    const upcomingSetNo = pendingNext ? pendingNext.sIdx + 1 : 1;

    return (
      <SafeAreaView style={styles.restScreen}>
        <View style={styles.restHeader}>
          <Text style={styles.restKicker}>REST & RECOVER</Text>
          <Text style={styles.restElapsed}>ELAPSED {formatClock(elapsedSec)}</Text>
        </View>

        <View style={styles.ringContainer}>
          <Svg width={RING_SIZE} height={RING_SIZE} style={styles.ringSvg}>
            <Circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              stroke={COLORS.deepMoss}
              strokeWidth={RING_STROKE}
              fill="none"
            />
            <Circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              stroke={isWarningWindow ? '#E5FF54' : COLORS.acidLime}
              strokeWidth={RING_STROKE}
              fill="none"
              strokeDasharray={`${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
            />
          </Svg>

          <View style={styles.ringCenter}>
            <Text style={[styles.restClock, isWarningWindow && styles.restClockWarn]}>
              {formatClock(remainingSec)}
            </Text>
            <Text style={styles.restStatusLabel}>
              {remainingSec === 0 ? 'TIME!' : isWarningWindow ? 'GET READY' : 'REMAINING'}
            </Text>
          </View>
        </View>

        <View style={styles.upNextCard}>
          <Text style={styles.upNextKicker}>UP NEXT</Text>
          {upcomingExercise ? (
            <>
              <Text style={styles.upNextName} numberOfLines={2}>
                {upcomingExercise.name}
              </Text>
              <Text style={styles.upNextMeta}>
                Set {upcomingSetNo} of {upcomingExercise.sets} • {upcomingExercise.repsMin}–
                {upcomingExercise.repsMax} reps
              </Text>
            </>
          ) : (
            <Text style={styles.upNextName}>Finish Session</Text>
          )}
        </View>
      </SafeAreaView>
    );
  }

  if (phase === 'finish') {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.finishWrap}>
          <View style={styles.finishTop}>
            <Text style={styles.kicker}>WORKOUT COMPLETE</Text>
            <Text style={styles.finishHeading}>Great session</Text>
            <Text style={styles.finishMeta}>
              {completedSets.length} sets completed • {Math.max(1, Math.round(elapsedSec / 60))} min
            </Text>
          </View>

          <View style={styles.effortCard}>
            <Text style={styles.effortLabel}>HOW HARD WAS IT? (1–10)</Text>
            <View style={styles.effortGrid}>
              {EFFORT_SCALE.map((n) => {
                const active = effort === n;
                return (
                  <Pressable
                    key={n}
                    onPress={() => setEffort(n)}
                    style={[styles.effortTile, active && styles.effortTileActive]}
                  >
                    <Text style={[styles.effortText, active && styles.effortTextActive]}>{n}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Pressable
            onPress={() => void handleSaveSession()}
            disabled={saving}
            style={({ pressed }) => [styles.nextBtn, pressed && styles.pressed]}
          >
            <Text style={styles.nextBtnText}>{saving ? 'SAVING...' : 'SAVE & FINISH'}</Text>
            <Ionicons name="checkmark-done" size={22} color={COLORS.obsidianText} />
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const progressRatio = Math.min(1, (completedSets.length + 0.25) / Math.max(1, totalSetsCount));

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topSection}>
        <View style={styles.topRow}>
          <View>
            <Text style={styles.kicker}>
              EXERCISE {exerciseIdx + 1} / {items.length}
            </Text>
            <Text style={styles.elapsedText}>{formatClock(elapsedSec)}</Text>
          </View>
          <Pressable
            onPress={confirmExit}
            style={styles.exitBtn}
            accessibilityLabel="Cancel workout"
          >
            <Ionicons name="close" size={20} color={COLORS.concrete} />
          </Pressable>
        </View>

        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${Math.round(progressRatio * 100)}%` }]} />
        </View>
      </View>

      <View style={styles.centerStage}>
        <View style={styles.badgeRow}>
          <View style={styles.muscleBadge}>
            <Text style={styles.muscleBadgeText}>
              {currentExercise.muscleGroup.replace(/_/g, ' ').toUpperCase()}
            </Text>
          </View>
          <View style={styles.setBadge}>
            <Text style={styles.setBadgeText}>
              SET {setIdx + 1} OF {totalSetsForExercise}
            </Text>
          </View>
        </View>

        <Text style={styles.exerciseTitle}>{currentExercise.name}</Text>
        <Text style={styles.targetText}>
          Target {currentExercise.repsMin}–{currentExercise.repsMax} reps •{' '}
          {currentExercise.restSeconds}s rest after
        </Text>

        <View style={styles.controlsStack}>
          <View style={styles.controlCard}>
            <Text style={styles.controlLabel}>REPS</Text>
            <View style={styles.stepperRow}>
              <Pressable
                onPress={() => setReps((r) => Math.max(1, r - 1))}
                style={({ pressed }) => [styles.stepBtn, pressed && styles.pressed]}
                accessibilityLabel="Decrease reps"
              >
                <Ionicons name="remove" size={24} color={COLORS.chalk} />
              </Pressable>
              <Text style={styles.stepVal}>{reps}</Text>
              <Pressable
                onPress={() => setReps((r) => r + 1)}
                style={({ pressed }) => [styles.stepBtn, pressed && styles.pressed]}
                accessibilityLabel="Increase reps"
              >
                <Ionicons name="add" size={24} color={COLORS.chalk} />
              </Pressable>
            </View>
          </View>

          <View style={styles.controlCard}>
            <Text style={styles.controlLabel}>WEIGHT (KG)</Text>
            <View style={styles.stepperRow}>
              <Pressable
                onPress={() => setWeight((w) => Math.max(0, Number((w - 2.5).toFixed(1))))}
                style={({ pressed }) => [styles.stepBtn, pressed && styles.pressed]}
                accessibilityLabel="Decrease weight"
              >
                <Ionicons name="remove" size={24} color={COLORS.chalk} />
              </Pressable>
              <Text style={styles.stepVal}>{weight === 0 ? 'BW' : `${weight}`}</Text>
              <Pressable
                onPress={() => setWeight((w) => Number((w + 2.5).toFixed(1)))}
                style={({ pressed }) => [styles.stepBtn, pressed && styles.pressed]}
                accessibilityLabel="Increase weight"
              >
                <Ionicons name="add" size={24} color={COLORS.chalk} />
              </Pressable>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.footer}>
        <Pressable
          onPress={handleNextSet}
          style={({ pressed }) => [styles.nextBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={isVeryLastSet ? 'Finish workout' : 'Next'}
        >
          <Text style={styles.nextBtnText}>{isVeryLastSet ? 'FINISH' : 'NEXT'}</Text>
          <Ionicons
            name={isVeryLastSet ? 'checkmark' : 'arrow-forward'}
            size={24}
            color={COLORS.obsidianText}
          />
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.lg,
  },
  emptyTitle: { color: COLORS.chalk, fontSize: 22, fontFamily: FONTS.headingSemi },
  topSection: { gap: SPACING.sm },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  kicker: {
    color: COLORS.acidLime,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.4,
  },
  elapsedText: {
    color: COLORS.concrete,
    fontSize: 14,
    fontFamily: FONTS.bodySemi,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  exitBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.deepMoss,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 5,
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.acidLime,
    borderRadius: RADIUS.pill,
  },
  centerStage: {
    flex: 1,
    justifyContent: 'center',
    gap: SPACING.md,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  muscleBadge: {
    backgroundColor: COLORS.deepMoss,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
  },
  muscleBadgeText: {
    color: COLORS.chalk,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1,
  },
  setBadge: {
    backgroundColor: 'rgba(181, 211, 52, 0.16)',
    borderWidth: 1,
    borderColor: COLORS.acidLime,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
  },
  setBadgeText: {
    color: COLORS.acidLime,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1,
  },
  exerciseTitle: {
    color: COLORS.chalk,
    fontSize: 32,
    fontFamily: FONTS.heading,
    lineHeight: 38,
  },
  targetText: {
    color: COLORS.concrete,
    fontSize: 14,
    fontFamily: FONTS.body,
  },
  controlsStack: {
    gap: SPACING.md,
    marginTop: SPACING.sm,
  },
  controlCard: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  controlLabel: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.3,
    textAlign: 'center',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepBtn: {
    width: 60,
    height: 60,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepVal: {
    color: COLORS.chalk,
    fontSize: 40,
    fontFamily: FONTS.heading,
    fontVariant: ['tabular-nums'],
  },
  footer: {
    paddingTop: SPACING.md,
  },
  nextBtn: {
    minHeight: 62,
    backgroundColor: COLORS.acidLime,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
  },
  nextBtnText: {
    color: COLORS.obsidianText,
    fontSize: 18,
    fontFamily: FONTS.heading,
    letterSpacing: 1.5,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.985 }] },

  // Rest screen
  restScreen: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.xl,
  },
  restHeader: {
    alignItems: 'center',
    gap: 4,
  },
  restKicker: {
    color: COLORS.acidLime,
    fontSize: 12,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 2,
  },
  restElapsed: {
    color: COLORS.concrete,
    fontSize: 12,
    fontFamily: FONTS.bodyMedium,
    fontVariant: ['tabular-nums'],
  },
  ringContainer: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringSvg: {
    position: 'absolute',
  },
  ringCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  restClock: {
    color: COLORS.chalk,
    fontSize: 54,
    fontFamily: FONTS.heading,
    fontVariant: ['tabular-nums'],
  },
  restClockWarn: {
    color: COLORS.acidLime,
  },
  restStatusLabel: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.6,
  },
  upNextCard: {
    width: '100%',
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.lg,
    alignItems: 'center',
    gap: 4,
  },
  upNextKicker: {
    color: COLORS.acidLime,
    fontSize: 10,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.4,
  },
  upNextName: {
    color: COLORS.chalk,
    fontSize: 20,
    fontFamily: FONTS.headingSemi,
    textAlign: 'center',
  },
  upNextMeta: {
    color: COLORS.concrete,
    fontSize: 13,
    fontFamily: FONTS.body,
  },

  // Finish screen
  finishWrap: {
    flex: 1,
    justifyContent: 'space-between',
    paddingVertical: SPACING.lg,
  },
  finishTop: { gap: SPACING.xs },
  finishHeading: { color: COLORS.chalk, fontSize: 34, fontFamily: FONTS.heading },
  finishMeta: { color: COLORS.concrete, fontSize: 15, fontFamily: FONTS.body },
  effortCard: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  effortLabel: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.2,
  },
  effortGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  effortTile: {
    width: '17.5%',
    minHeight: 50,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
  },
  effortTileActive: { backgroundColor: COLORS.acidLime },
  effortText: {
    color: COLORS.chalk,
    fontSize: 16,
    fontFamily: FONTS.bodyBold,
    fontVariant: ['tabular-nums'],
  },
  effortTextActive: { color: COLORS.obsidianText },
});
