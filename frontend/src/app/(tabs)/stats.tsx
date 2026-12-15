import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, FONTS, RADIUS, SPACING } from '../../constants/theme';
import { getMyStats, getWeeklyLeaderboard, type MeStats } from '../../api/routine-stats';
import { listSessions } from '../../api/sessions';
import type { LeaderboardEntry, SessionHistoryItem } from '../../types/Schema';

export default function StatsScreen() {
  const [stats, setStats] = useState<MeStats | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [sessions, setSessions] = useState<SessionHistoryItem[]>([]);
  const [expandedSession, setExpandedSession] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const [st, lb, hist] = await Promise.all([
            getMyStats(),
            getWeeklyLeaderboard().catch(() => []),
            listSessions().catch(() => []),
          ]);
          if (!active) return;
          setStats(st);
          setLeaderboard(lb);
          setSessions(hist);
        } finally {
          if (active) setLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, []),
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.kicker}>MERGE SORT RANKINGS</Text>
          <Text style={styles.heading}>Progress</Text>
        </View>

        {loading ? (
          <ActivityIndicator color={COLORS.acidLime} style={styles.loader} />
        ) : (
          <>
            <View style={styles.metricGrid}>
              <View style={styles.metricCard}>
                <Ionicons name="flame" size={20} color={COLORS.acidLime} />
                <Text style={styles.metricVal}>{stats?.streak_days ?? 0}d</Text>
                <Text style={styles.metricLabel}>STREAK</Text>
              </View>
              <View style={styles.metricCard}>
                <Ionicons name="barbell" size={20} color={COLORS.acidLime} />
                <Text style={styles.metricVal}>{stats?.workout_count ?? 0}</Text>
                <Text style={styles.metricLabel}>THIS WEEK</Text>
              </View>
              <View style={styles.metricCard}>
                <Ionicons name="time" size={20} color={COLORS.acidLime} />
                <Text style={styles.metricVal}>{stats?.total_minutes ?? 0}m</Text>
                <Text style={styles.metricLabel}>LIFETIME</Text>
              </View>
            </View>

            <View style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={styles.sectionLabel}>WEEKLY LEADERBOARD</Text>
                <Text style={styles.algoTag}>O(n log n)</Text>
              </View>
              {leaderboard.length === 0 ? (
                <Text style={styles.emptyText}>Complete a workout this week to enter rankings.</Text>
              ) : (
                leaderboard.map((entry) => (
                  <View
                    key={entry.user_id}
                    style={[styles.leaderRow, entry.is_me && styles.leaderRowMe]}
                  >
                    <Text style={[styles.rankBadge, entry.is_me && styles.meText]}>
                      #{entry.rank}
                    </Text>
                    <Text style={[styles.leaderName, entry.is_me && styles.meText]} numberOfLines={1}>
                      {entry.name} {entry.is_me ? '(You)' : ''}
                    </Text>
                    <Text style={[styles.leaderMins, entry.is_me && styles.meText]}>
                      {entry.minutes}m
                    </Text>
                  </View>
                ))
              )}
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>RECENT SESSIONS</Text>
              {sessions.length === 0 ? (
                <View style={styles.card}>
                  <Text style={styles.emptyText}>No workouts logged yet.</Text>
                </View>
              ) : (
                sessions.map((s) => {
                  const open = expandedSession === s.id;
                  const dateLabel = new Date(s.started_at).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  });
                  return (
                    <Pressable
                      key={s.id}
                      onPress={() => setExpandedSession(open ? null : s.id)}
                      style={styles.sessionCard}
                    >
                      <View style={styles.sessionTop}>
                        <View>
                          <Text style={styles.sessionDate}>{dateLabel}</Text>
                          <Text style={styles.sessionMeta}>
                            {s.total_minutes} min • {s.sets.length} sets
                            {s.effort_rating ? ` • RPE ${s.effort_rating}/10` : ''}
                          </Text>
                        </View>
                        <Ionicons
                          name={open ? 'chevron-up' : 'chevron-down'}
                          size={18}
                          color={COLORS.concrete}
                        />
                      </View>
                      {open && s.sets.length > 0 && (
                        <View style={styles.setsBox}>
                          {s.sets.map((st, idx) => (
                            <Text key={`${st.exercise_id}-${st.set_no}-${idx}`} style={styles.setLine}>
                              • {st.name} #{st.set_no}: {st.reps} reps @ {st.weight} kg
                            </Text>
                          ))}
                        </View>
                      )}
                    </Pressable>
                  );
                })
              )}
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
  header: { marginTop: SPACING.xs },
  kicker: {
    color: COLORS.acidLime,
    fontSize: 10,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.3,
  },
  heading: { color: COLORS.chalk, fontSize: 28, fontFamily: FONTS.heading },
  loader: { marginTop: SPACING.xl },
  metricGrid: { flexDirection: 'row', gap: SPACING.sm },
  metricCard: {
    flex: 1,
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    alignItems: 'center',
    gap: 4,
  },
  metricVal: {
    color: COLORS.chalk,
    fontSize: 24,
    fontFamily: FONTS.heading,
    fontVariant: ['tabular-nums'],
  },
  metricLabel: { color: COLORS.concrete, fontSize: 10, fontFamily: FONTS.bodyBold },
  card: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionLabel: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.2,
  },
  algoTag: { color: COLORS.acidLime, fontSize: 11, fontFamily: FONTS.bodyBold },
  emptyText: { color: COLORS.concrete, fontSize: 13, fontFamily: FONTS.body },
  leaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
    gap: SPACING.sm,
  },
  leaderRowMe: { backgroundColor: COLORS.acidLime },
  rankBadge: {
    color: COLORS.acidLime,
    fontSize: 14,
    fontFamily: FONTS.bodyBold,
    width: 34,
    fontVariant: ['tabular-nums'],
  },
  leaderName: { color: COLORS.chalk, fontSize: 14, fontFamily: FONTS.bodySemi, flex: 1 },
  leaderMins: {
    color: COLORS.chalk,
    fontSize: 14,
    fontFamily: FONTS.bodyBold,
    fontVariant: ['tabular-nums'],
  },
  meText: { color: COLORS.obsidianText },
  section: { gap: SPACING.sm },
  sessionCard: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  sessionTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sessionDate: { color: COLORS.chalk, fontSize: 15, fontFamily: FONTS.bodyBold },
  sessionMeta: { color: COLORS.concrete, fontSize: 12, fontFamily: FONTS.body, marginTop: 2 },
  setsBox: {
    borderTopWidth: 1,
    borderTopColor: COLORS.obsidian,
    paddingTop: SPACING.xs,
    gap: 3,
  },
  setLine: { color: COLORS.chalk, fontSize: 12, fontFamily: FONTS.body, opacity: 0.9 },
});
