import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, FONTS, RADIUS, SPACING } from '../../constants/theme';
import { IconButton } from '../../components/ui/IconButton';
import { listExercises, type ExerciseSortField } from '../../api/exercises';
import { generateWorkout, type GenerateWorkoutResponse } from '../../api/workouts';
import { getRecommendedSplit } from '../../api/plans';
import { getAvailability, getBestAvailability } from '../../api/availability';
import { getWeeklyLeaderboard, saveRoutine } from '../../api/routine-stats';
import type {
  AvailabilitySlot,
  Equipment,
  ExerciseRow,
  LeaderboardEntry,
  SplitRecommendation,
} from '../../types/Schema';

const MUSCLES = ['all', 'legs', 'chest', 'back', 'shoulders', 'arms', 'core', 'full_body'];
const EQUIPMENTS: { label: string; value: 'all' | Equipment }[] = [
  { label: 'All', value: 'all' },
  { label: 'Bodyweight', value: 'none' },
  { label: 'Dumbbells', value: 'dumbbells' },
  { label: 'Gym', value: 'gym' },
];
const SORT_OPTIONS: { label: string; value: ExerciseSortField }[] = [
  { label: 'A–Z', value: 'name' },
  { label: 'Strength', value: 'strength_value' },
  { label: 'Fat Loss', value: 'fat_loss_value' },
  { label: 'Endurance', value: 'endurance_value' },
  { label: 'Mobility', value: 'mobility_value' },
  { label: 'Hypertrophy', value: 'hypertrophy_value' },
  { label: 'Shortest', value: 'minutes' },
];

const LAB_MINUTES = [15, 20, 30, 45, 60];
const LAB_FOCUSES = ['full_body', 'upper', 'lower', 'core', 'mobility'];

export default function ExploreScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<'library' | 'daa'>('library');

  // Library state
  const [muscle, setMuscle] = useState<string>('all');
  const [equipment, setEquipment] = useState<'all' | Equipment>('all');
  const [forMe, setForMe] = useState<boolean>(true);
  const [sortBy, setSortBy] = useState<ExerciseSortField>('name');
  const [exercises, setExercises] = useState<ExerciseRow[]>([]);
  const [loadingEx, setLoadingEx] = useState(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [pickedIds, setPickedIds] = useState<number[]>([]);
  const [savedToast, setSavedToast] = useState(false);

  // DAA Lab state
  const [algo, setAlgo] = useState<'knapsack' | 'split' | 'mergesort' | 'intervals'>('knapsack');
  const [labMinutes, setLabMinutes] = useState<number>(30);
  const [labFocus, setLabFocus] = useState<string>('full_body');
  const [labLoading, setLabLoading] = useState(false);
  const [knapsackData, setKnapsackData] = useState<GenerateWorkoutResponse | null>(null);
  const [splitRec, setSplitRec] = useState<SplitRecommendation | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [rawSlots, setRawSlots] = useState<AvailabilitySlot[]>([]);
  const [bestSlots, setBestSlots] = useState<AvailabilitySlot[]>([]);

  useEffect(() => {
    if (tab !== 'library') return;
    let active = true;
    listExercises({
      muscle: muscle === 'all' ? undefined : muscle,
      equipment: equipment === 'all' ? undefined : equipment,
      for_me: forMe,
      sort: sortBy,
    })
      .then((rows) => {
        if (active) setExercises(rows);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoadingEx(false);
      });
    return () => {
      active = false;
    };
  }, [tab, muscle, equipment, forMe, sortBy]);

  useEffect(() => {
    if (tab !== 'daa') return;
    let active = true;
    (async () => {
      try {
        if (algo === 'knapsack') {
          const res = await generateWorkout({ minutes: labMinutes, focus: labFocus });
          if (active) setKnapsackData(res);
        } else if (algo === 'split') {
          const rec = await getRecommendedSplit();
          if (active) setSplitRec(rec);
        } else if (algo === 'mergesort') {
          const rows = await getWeeklyLeaderboard();
          if (active) setLeaderboard(rows);
        } else {
          const [raw, best] = await Promise.all([getAvailability(), getBestAvailability()]);
          if (active) {
            setRawSlots(raw);
            setBestSlots(best);
          }
        }
      } catch {
        // ignore offline
      } finally {
        if (active) setLabLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [tab, algo, labMinutes, labFocus]);

  const togglePick = (id: number) => {
    setPickedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSaveCustomRoutine = async () => {
    if (!pickedIds.length) return;
    await saveRoutine({
      name: `Custom (${pickedIds.length})`,
      exercise_ids: pickedIds,
    });
    setPickedIds([]);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const startCustomNow = () => {
    const chosen = exercises.filter((e) => pickedIds.includes(e.id));
    if (!chosen.length) return;
    router.push({
      pathname: '/workout/active',
      params: {
        minutes: String(chosen.reduce((s, e) => s + e.minutes, 0)),
        items: JSON.stringify(
          chosen.map((e) => ({
            exerciseId: e.id,
            name: e.name,
            muscleGroup: e.muscle_group,
            sets: 3,
            repsMin: 8,
            repsMax: 12,
            restSeconds: 60,
            suggestedWeight: e.equipment === 'none' ? 0 : e.equipment === 'dumbbells' ? 10 : 20,
          })),
        ),
      },
    });
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.headerWrap}>
        <View style={styles.topRow}>
          <View>
            <Text style={styles.kicker}>EXPLORE & ALGORITHMS</Text>
            <Text style={styles.heading}>{tab === 'library' ? 'Exercises' : 'DAA Lab'}</Text>
          </View>
          <View style={styles.switchWrap}>
            <Pressable
              onPress={() => setTab('library')}
              style={[styles.switchPill, tab === 'library' && styles.switchPillActive]}
            >
              <Ionicons
                name="barbell-outline"
                size={16}
                color={tab === 'library' ? COLORS.obsidianText : COLORS.chalk}
              />
            </Pressable>
            <Pressable
              onPress={() => setTab('daa')}
              style={[styles.switchPill, tab === 'daa' && styles.switchPillActive]}
            >
              <Ionicons
                name="git-network-outline"
                size={16}
                color={tab === 'daa' ? COLORS.obsidianText : COLORS.chalk}
              />
            </Pressable>
          </View>
        </View>
      </View>

      {tab === 'library' ? (
        <>
          <View style={styles.filtersWrap}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.chipRow}>
                <Pressable
                  onPress={() => setForMe((v) => !v)}
                  style={[styles.filterChip, forMe && styles.filterChipActive]}
                >
                  <Ionicons
                    name="person"
                    size={12}
                    color={forMe ? COLORS.obsidianText : COLORS.acidLime}
                  />
                  <Text style={[styles.chipText, forMe && styles.chipTextActive]}>For Me</Text>
                </Pressable>
                {EQUIPMENTS.map((eq) => {
                  const active = equipment === eq.value;
                  return (
                    <Pressable
                      key={eq.value}
                      onPress={() => setEquipment(eq.value)}
                      style={[styles.filterChip, active && styles.filterChipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {eq.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.chipRow}>
                {MUSCLES.map((m) => {
                  const active = muscle === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setMuscle(m)}
                      style={[styles.filterChip, active && styles.filterChipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {m.replace('_', ' ')}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.chipRow}>
                <View style={styles.sortTag}>
                  <Ionicons name="swap-vertical" size={12} color={COLORS.acidLime} />
                  <Text style={styles.sortTagText}>MERGE SORT</Text>
                </View>
                {SORT_OPTIONS.map((s) => {
                  const active = sortBy === s.value;
                  return (
                    <Pressable
                      key={s.value}
                      onPress={() => setSortBy(s.value)}
                      style={[styles.filterChip, active && styles.filterChipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {s.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          </View>

          {pickedIds.length > 0 && (
            <View style={styles.pickBar}>
              <Text style={styles.pickCount}>{pickedIds.length} selected</Text>
              <View style={styles.pickActions}>
                <IconButton
                  icon="close"
                  variant="ghost"
                  size="sm"
                  accessibilityLabel="Clear selection"
                  onPress={() => setPickedIds([])}
                />
                <IconButton
                  icon="bookmark-outline"
                  variant="secondary"
                  size="sm"
                  accessibilityLabel="Save selection as routine"
                  onPress={handleSaveCustomRoutine}
                />
                <IconButton
                  icon="play"
                  variant="primary"
                  size="sm"
                  accessibilityLabel="Start selected exercises"
                  onPress={startCustomNow}
                />
              </View>
            </View>
          )}

          {savedToast && (
            <View style={styles.toast}>
              <Ionicons name="checkmark-circle" size={16} color={COLORS.acidLime} />
              <Text style={styles.toastText}>Routine saved to Home</Text>
            </View>
          )}

          <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
            {loadingEx ? (
              <ActivityIndicator color={COLORS.acidLime} style={styles.loader} />
            ) : (
              exercises.slice(0, 80).map((ex) => {
                const isExpanded = expandedId === ex.id;
                const isPicked = pickedIds.includes(ex.id);
                return (
                  <Pressable
                    key={ex.id}
                    onPress={() => setExpandedId(isExpanded ? null : ex.id)}
                    style={[styles.exCard, isPicked && styles.exCardPicked]}
                  >
                    <View style={styles.exTop}>
                      <View style={styles.exInfo}>
                        <Text style={styles.exName}>{ex.name}</Text>
                        <Text style={styles.exMeta}>
                          {ex.muscle_group.replace('_', ' ')} • {ex.pattern.replace('_', ' ')} •{' '}
                          {ex.minutes}m
                        </Text>
                      </View>
                      <IconButton
                        icon={isPicked ? 'checkmark' : 'add'}
                        variant={isPicked ? 'primary' : 'ghost'}
                        size="sm"
                        accessibilityLabel={`Select ${ex.name}`}
                        onPress={() => togglePick(ex.id)}
                      />
                    </View>

                    {isExpanded && (
                      <View style={styles.scoreGrid}>
                        <ScorePill label="STR" val={ex.strength_value} />
                        <ScorePill label="HYP" val={ex.hypertrophy_value} />
                        <ScorePill label="FAT" val={ex.fat_loss_value} />
                        <ScorePill label="END" val={ex.endurance_value} />
                        <ScorePill label="MOB" val={ex.mobility_value} />
                      </View>
                    )}
                  </Pressable>
                );
              })
            )}
          </ScrollView>
        </>
      ) : (
        <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
          <View style={styles.algoRow}>
            {(
              [
                { id: 'knapsack', label: 'Knapsack' },
                { id: 'split', label: 'Split' },
                { id: 'mergesort', label: 'MergeSort' },
                { id: 'intervals', label: 'Intervals' },
              ] as const
            ).map((a) => {
              const active = algo === a.id;
              return (
                <Pressable
                  key={a.id}
                  onPress={() => setAlgo(a.id)}
                  style={[styles.algoTab, active && styles.algoTabActive]}
                >
                  <Text style={[styles.algoTabText, active && styles.algoTabTextActive]}>
                    {a.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {algo === 'split' && (
            <View style={styles.labCard}>
              <Text style={styles.labTitle}>Algorithmic Split Optimizer</Text>
              <Text style={styles.labSub}>
                Scores candidate splits across weekly frequency, recovery overlap, cycle alignment, equipment & level.
              </Text>
              {labLoading || !splitRec ? (
                <ActivityIndicator color={COLORS.acidLime} />
              ) : (
                <>
                  <View style={styles.splitHeroBox}>
                    <Text style={styles.compareKicker}>OPTIMAL SPLIT</Text>
                    <Text style={styles.labTitle}>{splitRec.label}</Text>
                    <Text style={styles.labSub}>{splitRec.reason}</Text>
                  </View>
                  <Text style={styles.sectionLabel}>ROTATION ORDER</Text>
                  {splitRec.focuses.map((f, idx) => (
                    <View key={`${f}-${idx}`} style={styles.slotRow}>
                      <Text style={styles.rankNum}>D{idx + 1}</Text>
                      <Text style={styles.slotText}>{f.replace(/_/g, ' ').toUpperCase()}</Text>
                    </View>
                  ))}
                </>
              )}
            </View>
          )}

          {algo === 'knapsack' && (
            <View style={styles.labCard}>
              <Text style={styles.labTitle}>Grouped 0/1 Knapsack DP vs Greedy</Text>
              <Text style={styles.labSub}>
                DP guarantees maximum value within time W with ≤1 exercise per pattern: O(G·W). Greedy sorts by value/minute: O(n log n).
              </Text>

              <Text style={styles.sectionLabel}>TIME CAPACITY (W)</Text>
              <View style={styles.chipWrap}>
                {LAB_MINUTES.map((m) => (
                  <Pressable
                    key={m}
                    onPress={() => setLabMinutes(m)}
                    style={[styles.filterChip, labMinutes === m && styles.filterChipActive]}
                  >
                    <Text style={[styles.chipText, labMinutes === m && styles.chipTextActive]}>
                      {m}m
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.sectionLabel}>FOCUS POOL</Text>
              <View style={styles.chipWrap}>
                {LAB_FOCUSES.map((f) => (
                  <Pressable
                    key={f}
                    onPress={() => setLabFocus(f)}
                    style={[styles.filterChip, labFocus === f && styles.filterChipActive]}
                  >
                    <Text style={[styles.chipText, labFocus === f && styles.chipTextActive]}>
                      {f.replace('_', ' ')}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {labLoading || !knapsackData ? (
                <ActivityIndicator color={COLORS.acidLime} />
              ) : (
                <>
                  <View style={styles.compareGrid}>
                    <View style={[styles.compareBox, styles.compareBoxBest]}>
                      <Text style={styles.compareKicker}>0/1 KNAPSACK DP</Text>
                      <Text style={styles.compareScore}>{knapsackData.dp_score ?? 0}</Text>
                      <Text style={styles.compareMeta}>
                        {knapsackData.total_minutes}/{labMinutes}m • {knapsackData.items.length} ex
                      </Text>
                      {knapsackData.items.map((it) => (
                        <Text key={it.exercise.id} style={styles.compareItem} numberOfLines={1}>
                          • {it.exercise.name} ({it.value}pt/{it.exercise.minutes}m)
                        </Text>
                      ))}
                    </View>

                    <View style={styles.compareBox}>
                      <Text style={styles.compareKickerMuted}>GREEDY RATIO</Text>
                      <Text style={styles.compareScoreMuted}>{knapsackData.greedy_score ?? 0}</Text>
                      <Text style={styles.compareMeta}>
                        {knapsackData.greedy_minutes ?? 0}/{labMinutes}m •{' '}
                        {knapsackData.greedy_items?.length ?? 0} ex
                      </Text>
                      {(knapsackData.greedy_items ?? []).map((it) => (
                        <Text key={it.exercise.id} style={styles.compareItem} numberOfLines={1}>
                          • {it.exercise.name} ({it.value}pt/{it.exercise.minutes}m)
                        </Text>
                      ))}
                    </View>
                  </View>

                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: '/workout/engine',
                        params: {
                          minutes: String(labMinutes),
                          focus: labFocus,
                        },
                      })
                    }
                    style={styles.engineCta}
                  >
                    <Ionicons name="analytics-outline" size={18} color={COLORS.obsidianText} />
                    <Text style={styles.engineCtaText}>OPEN WORKOUT ENGINE</Text>
                  </Pressable>
                </>
              )}
            </View>
          )}

          {algo === 'mergesort' && (
            <View style={styles.labCard}>
              <Text style={styles.labTitle}>Divide & Conquer Merge Sort</Text>
              <Text style={styles.labSub}>
                Deterministic O(n log n) stable sort applied to rank weekly leaderboard minutes & exercise scores.
              </Text>
              {labLoading ? (
                <ActivityIndicator color={COLORS.acidLime} />
              ) : leaderboard.length === 0 ? (
                <Text style={styles.labSub}>Log a workout session to populate live rankings.</Text>
              ) : (
                leaderboard.map((row) => (
                  <View key={row.user_id} style={styles.rankRow}>
                    <Text style={styles.rankNum}>#{row.rank}</Text>
                    <Text style={styles.rankName}>{row.name}</Text>
                    <Text style={styles.rankVal}>{row.minutes}m</Text>
                  </View>
                ))
              )}
            </View>
          )}

          {algo === 'intervals' && (
            <View style={styles.labCard}>
              <View style={styles.labHeadRow}>
                <View style={styles.flex1}>
                  <Text style={styles.labTitle}>Interval Scheduling</Text>
                  <Text style={styles.labSub}>
                    Earliest-finish-time greedy algorithm selects maximum non-overlapping windows: O(n log n).
                  </Text>
                </View>
                <IconButton
                  icon="add"
                  variant="primary"
                  size="sm"
                  accessibilityLabel="Edit availability slots"
                  onPress={() => router.push('/availability')}
                />
              </View>
              {labLoading ? (
                <ActivityIndicator color={COLORS.acidLime} />
              ) : (
                <>
                  <Text style={styles.sectionLabel}>
                    SELECTED {bestSlots.length} OF {rawSlots.length} SLOTS
                  </Text>
                  {bestSlots.map((s) => (
                    <View key={s.id} style={styles.slotRow}>
                      <Ionicons name="checkmark-circle" size={16} color={COLORS.acidLime} />
                      <Text style={styles.slotText}>
                        Day {s.day_of_week}: {s.start_time} – {s.end_time}
                      </Text>
                    </View>
                  ))}
                  {rawSlots.length === 0 && (
                    <Text style={styles.labSub}>Tap + to add overlapping availability slots.</Text>
                  )}
                </>
              )}
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function ScorePill({ label, val }: { label: string; val: number }) {
  return (
    <View style={styles.scorePill}>
      <Text style={styles.scoreLabel}>{label}</Text>
      <Text style={styles.scoreVal}>{val}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.obsidian },
  headerWrap: { paddingHorizontal: SPACING.md, paddingTop: SPACING.xs },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kicker: {
    color: COLORS.acidLime,
    fontSize: 10,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.3,
  },
  heading: { color: COLORS.chalk, fontSize: 28, fontFamily: FONTS.heading },
  switchWrap: {
    flexDirection: 'row',
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: 4,
    gap: 4,
  },
  switchPill: {
    width: 44,
    height: 38,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchPillActive: { backgroundColor: COLORS.acidLime },
  filtersWrap: { paddingVertical: SPACING.sm, gap: SPACING.xs },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.md,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  splitHeroBox: {
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: 4,
    borderWidth: 1,
    borderColor: COLORS.acidLime,
  },
  filterChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.deepMoss,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  filterChipActive: { backgroundColor: COLORS.acidLime },
  chipText: {
    color: COLORS.chalk,
    fontSize: 12,
    fontFamily: FONTS.bodySemi,
    textTransform: 'capitalize',
  },
  chipTextActive: { color: COLORS.obsidianText, fontFamily: FONTS.bodyBold },
  sortTag: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: 4 },
  sortTagText: { color: COLORS.acidLime, fontSize: 10, fontFamily: FONTS.bodyBold },
  pickBar: {
    marginHorizontal: SPACING.md,
    marginBottom: SPACING.xs,
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    paddingLeft: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: COLORS.acidLime,
  },
  pickCount: { color: COLORS.acidLime, fontSize: 13, fontFamily: FONTS.bodyBold },
  pickActions: { flexDirection: 'row', gap: SPACING.xs },
  toast: {
    marginHorizontal: SPACING.md,
    marginBottom: SPACING.xs,
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toastText: { color: COLORS.acidLime, fontSize: 12, fontFamily: FONTS.bodyBold },
  listContent: { padding: SPACING.md, gap: SPACING.sm, paddingBottom: SPACING.xl },
  loader: { marginTop: SPACING.xl },
  exCard: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  exCardPicked: { borderWidth: 1, borderColor: COLORS.acidLime },
  exTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  exInfo: { flex: 1, gap: 2 },
  exName: { color: COLORS.chalk, fontSize: 15, fontFamily: FONTS.bodyBold },
  exMeta: {
    color: COLORS.concrete,
    fontSize: 12,
    fontFamily: FONTS.body,
    textTransform: 'capitalize',
  },
  scoreGrid: {
    flexDirection: 'row',
    gap: SPACING.xs,
    borderTopWidth: 1,
    borderTopColor: COLORS.obsidian,
    paddingTop: SPACING.sm,
  },
  scorePill: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.sm,
    paddingVertical: 6,
    alignItems: 'center',
  },
  scoreLabel: { color: COLORS.concrete, fontSize: 9, fontFamily: FONTS.bodyBold },
  scoreVal: { color: COLORS.acidLime, fontSize: 14, fontFamily: FONTS.bodyBold },
  algoRow: { flexDirection: 'row', gap: SPACING.xs },
  algoTab: {
    flex: 1,
    minHeight: 42,
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  algoTabActive: { backgroundColor: COLORS.acidLime },
  algoTabText: { color: COLORS.chalk, fontSize: 12, fontFamily: FONTS.bodyBold },
  algoTabTextActive: { color: COLORS.obsidianText },
  labCard: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  labHeadRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: SPACING.sm },
  flex1: { flex: 1 },
  labTitle: { color: COLORS.chalk, fontSize: 18, fontFamily: FONTS.headingSemi },
  labSub: { color: COLORS.concrete, fontSize: 12, fontFamily: FONTS.body, lineHeight: 18 },
  sectionLabel: {
    color: COLORS.concrete,
    fontSize: 10,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.1,
    marginTop: 4,
  },
  compareGrid: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.xs },
  compareBox: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    gap: 4,
  },
  compareBoxBest: { borderWidth: 1, borderColor: COLORS.acidLime },
  compareKicker: { color: COLORS.acidLime, fontSize: 10, fontFamily: FONTS.bodyBold },
  compareKickerMuted: { color: COLORS.concrete, fontSize: 10, fontFamily: FONTS.bodyBold },
  compareScore: { color: COLORS.acidLime, fontSize: 28, fontFamily: FONTS.heading },
  compareScoreMuted: { color: COLORS.chalk, fontSize: 28, fontFamily: FONTS.heading },
  compareMeta: { color: COLORS.concrete, fontSize: 11, fontFamily: FONTS.bodyMedium, marginBottom: 4 },
  compareItem: { color: COLORS.chalk, fontSize: 11, fontFamily: FONTS.body },
  engineCta: {
    marginTop: SPACING.xs,
    minHeight: 48,
    backgroundColor: COLORS.acidLime,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  engineCtaText: {
    color: COLORS.obsidianText,
    fontSize: 13,
    fontFamily: FONTS.heading,
    letterSpacing: 1,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
    gap: SPACING.sm,
  },
  rankNum: { color: COLORS.acidLime, fontSize: 14, fontFamily: FONTS.bodyBold, width: 32 },
  rankName: { color: COLORS.chalk, fontSize: 14, fontFamily: FONTS.bodySemi, flex: 1 },
  rankVal: { color: COLORS.chalk, fontSize: 14, fontFamily: FONTS.bodyBold },
  slotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
  },
  slotText: { color: COLORS.chalk, fontSize: 13, fontFamily: FONTS.bodySemi },
});
