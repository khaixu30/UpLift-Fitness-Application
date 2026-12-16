import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { useAuth } from '../../context/AuthContext';
import { generateWorkout, type GenerateWorkoutResponse } from '../../api/workouts';
import { useEnginePlayback } from '../../hooks/useEnginePlayback';
import { PipelineStepper } from '../../components/engine/PipelineStepper';
import { ConfigSection, type EngineDraftParams } from '../../components/engine/ConfigSection';
import { CandidatePoolSection } from '../../components/engine/CandidatePoolSection';
import { DpMatrixSection } from '../../components/engine/DpMatrixSection';
import { BacktrackSection } from '../../components/engine/BacktrackSection';
import { FinalWorkoutSection } from '../../components/engine/FinalWorkoutSection';
import { PlaybackControlsBar } from '../../components/engine/PlaybackControlsBar';

export default function WorkoutEngineScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const params = useLocalSearchParams<{ minutes?: string; focus?: string }>();

  const initialDraft = useMemo<EngineDraftParams>(() => {
    const parsedMinutes = Number(params.minutes);
    const defaultMinutes =
      Number.isFinite(parsedMinutes) && parsedMinutes >= 5 && parsedMinutes <= 180
        ? Math.round(parsedMinutes)
        : (profile?.default_minutes ?? 30);

    return {
      minutes: defaultMinutes,
      focus: params.focus || undefined,
      goal: profile?.goal ?? 'general_fitness',
      secondary_goal: profile?.secondary_goal ?? null,
      equipment: profile?.equipment ?? 'none',
      level: profile?.level ?? 'beginner',
    };
  }, [params.minutes, params.focus, profile]);

  const [draft, setDraft] = useState<EngineDraftParams>(initialDraft);
  const [data, setData] = useState<GenerateWorkoutResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  const trace = data?.engine_trace ?? null;
  const {
    snapshot,
    isPlaying,
    speed,
    setSpeed,
    play,
    pause,
    replay,
    nextStep,
    prevStep,
    seekTo,
    reset,
  } = useEnginePlayback(trace);

  const runFetch = useCallback(
    (target: EngineDraftParams, seq: number) => {
      generateWorkout({
        minutes: target.minutes,
        focus: target.focus,
        goal: target.goal,
        secondary_goal: target.secondary_goal,
        equipment: target.equipment,
        level: target.level,
        trace: true,
      })
        .then((res) => {
          if (seq !== requestSeqRef.current) return;
          setData(res);
          setErrorMsg(null);
          reset(false);
        })
        .catch((err: unknown) => {
          if (seq !== requestSeqRef.current) return;
          setErrorMsg(
            err instanceof Error ? err.message : 'Could not run workout engine.',
          );
        })
        .finally(() => {
          if (seq !== requestSeqRef.current) return;
          setLoading(false);
        });
    },
    [reset],
  );

  useEffect(() => {
    const seq = ++requestSeqRef.current;
    runFetch(initialDraft, seq);
    return () => {
      requestSeqRef.current += 1;
    };
  }, [initialDraft, runFetch]);

  const handleChangeDraft = (patch: Partial<EngineDraftParams>) => {
    const next: EngineDraftParams = { ...draft, ...patch };
    setDraft(next);
    setLoading(true);
    setErrorMsg(null);
    const seq = ++requestSeqRef.current;
    runFetch(next, seq);
  };

  const handleResetToProfile = () => {
    setDraft(initialDraft);
    setLoading(true);
    setErrorMsg(null);
    const seq = ++requestSeqRef.current;
    runFetch(initialDraft, seq);
  };

  const handleRetry = () => {
    setLoading(true);
    setErrorMsg(null);
    const seq = ++requestSeqRef.current;
    runFetch(draft, seq);
  };

  const isModified =
    draft.minutes !== initialDraft.minutes ||
    draft.focus !== initialDraft.focus ||
    draft.goal !== initialDraft.goal ||
    draft.secondary_goal !== initialDraft.secondary_goal ||
    draft.equipment !== initialDraft.equipment ||
    draft.level !== initialDraft.level;

  const handleJumpStage = (stage: 0 | 1 | 2 | 3 | 4 | 5) => {
    if (stage <= 2) seekTo(0);
    else if (stage === 3) seekTo(snapshot.phaseIndices.dpStart);
    else if (stage === 4) seekTo(snapshot.phaseIndices.backtrackStart);
    else seekTo(snapshot.phaseIndices.completeStart);
  };

  const handleOpenPreview = () => {
    router.push({
      pathname: '/workout/plan',
      params: {
        minutes: String(draft.minutes),
        ...(draft.focus ? { focus: draft.focus } : {}),
        ...(isModified
          ? {
              goal: draft.goal,
              secondaryGoal: draft.secondary_goal ?? '',
              equipment: draft.equipment,
              level: draft.level,
            }
          : {}),
      },
    });
  };

  const handleStartWorkout = () => {
    const activeItems = data?.items ?? [];
    if (!activeItems.length) return;
    router.push({
      pathname: '/workout/active',
      params: {
        minutes: String(draft.minutes),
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
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.headerWrap}>
        <View style={styles.navRow}>
          <IconButton
            icon="arrow-back"
            variant="secondary"
            size="sm"
            accessibilityLabel="Back"
            onPress={() => router.back()}
          />
          <View style={styles.titleBlock}>
            <Text style={styles.kicker}>GROUPED 0/1 KNAPSACK DP</Text>
            <Text style={styles.heading}>WORKOUT ENGINE</Text>
          </View>
          <IconButton
            icon="refresh"
            variant="secondary"
            size="sm"
            loading={loading}
            accessibilityLabel="Rerun algorithm"
            onPress={handleRetry}
          />
        </View>

        <PipelineStepper
          activeStage={snapshot.pipelineStage}
          onJumpStage={handleJumpStage}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <ConfigSection
          config={trace?.config ?? null}
          draft={draft}
          isModified={isModified}
          loading={loading}
          onChangeDraft={handleChangeDraft}
          onResetToProfile={handleResetToProfile}
        />

        {loading && !data ? (
          <View style={styles.centerCard}>
            <ActivityIndicator color={COLORS.acidLime} size="large" />
            <Text style={styles.loadingText}>Executing Knapsack DP & recording trace…</Text>
          </View>
        ) : errorMsg ? (
          <View style={styles.errorCard}>
            <Ionicons name="alert-circle-outline" size={22} color={COLORS.danger} />
            <Text style={styles.errorTitle}>Could not generate engine trace</Text>
            <Text style={styles.errorText}>{errorMsg}</Text>
            <Pressable onPress={handleRetry} style={styles.retryBtn}>
              <Text style={styles.retryText}>RETRY</Text>
            </Pressable>
          </View>
        ) : (
          data && (
            <>
              {loading && (
                <View style={styles.recomputingBanner}>
                  <ActivityIndicator color={COLORS.acidLime} size="small" />
                  <Text style={styles.recomputingText}>
                    Recomputing DP trace on backend…
                  </Text>
                </View>
              )}

              <CandidatePoolSection
                candidates={trace?.candidates ?? []}
                candidateStates={snapshot.candidateStates}
                activeItemId={snapshot.activeItemId}
              />

              <DpMatrixSection snapshot={snapshot} />

              <BacktrackSection
                bestTerminal={snapshot.bestTerminal}
                trail={snapshot.backtrackTrail}
                capacity={snapshot.capacity}
              />

              <FinalWorkoutSection
                data={data}
                isComplete={snapshot.phase === 'complete'}
                onOpenPreview={handleOpenPreview}
                onStartWorkout={handleStartWorkout}
              />
            </>
          )
        )}
      </ScrollView>

      {trace && trace.events.length > 0 && (
        <PlaybackControlsBar
          currentStep={snapshot.currentStep}
          totalSteps={snapshot.totalSteps}
          isPlaying={isPlaying}
          speed={speed}
          phaseIndices={snapshot.phaseIndices}
          onPlay={play}
          onPause={pause}
          onReplay={replay}
          onPrev={prevStep}
          onNext={nextStep}
          onSeek={seekTo}
          onChangeSpeed={setSpeed}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
  },
  headerWrap: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.xs,
    paddingBottom: SPACING.sm,
    gap: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.deepMoss,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  titleBlock: {
    flex: 1,
    alignItems: 'center',
  },
  kicker: {
    color: COLORS.acidLime,
    fontSize: 10,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.3,
  },
  heading: {
    color: COLORS.chalk,
    fontSize: 18,
    fontFamily: FONTS.heading,
    letterSpacing: 1,
  },
  scrollContent: {
    padding: SPACING.md,
    gap: SPACING.md,
    paddingBottom: SPACING.xl,
  },
  centerCard: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  loadingText: {
    color: COLORS.concrete,
    fontSize: 13,
    fontFamily: FONTS.bodyMedium,
  },
  errorCard: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.lg,
    alignItems: 'center',
    gap: SPACING.xs,
    borderWidth: 1,
    borderColor: 'rgba(224, 96, 85, 0.4)',
  },
  errorTitle: {
    color: COLORS.chalk,
    fontSize: 16,
    fontFamily: FONTS.headingSemi,
  },
  errorText: {
    color: COLORS.concrete,
    fontSize: 13,
    fontFamily: FONTS.body,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: SPACING.xs,
    backgroundColor: COLORS.acidLime,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  retryText: {
    color: COLORS.obsidianText,
    fontSize: 12,
    fontFamily: FONTS.bodyBold,
  },
  recomputingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.sm,
    paddingVertical: 8,
  },
  recomputingText: {
    color: COLORS.acidLime,
    fontSize: 12,
    fontFamily: FONTS.bodySemi,
  },
});
