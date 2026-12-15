import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, FONTS, RADIUS, SPACING } from '../../constants/theme';
import { IconButton } from '../../components/ui/IconButton';
import { deleteRoutine, getRoutines } from '../../api/routine-stats';
import { useAuth } from '../../context/AuthContext';
import type { Routine } from '../../types/Schema';

function formatGoalLabel(code?: string | null): string {
  if (!code) return 'None';
  return code
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function ProfileScreen() {
  const router = useRouter();
  const { user, profile, signOut } = useAuth();
  const [routines, setRoutines] = useState<Routine[]>([]);

  useFocusEffect(
    useCallback(() => {
      void getRoutines()
        .then(setRoutines)
        .catch(() => undefined);
    }, []),
  );

  const handleDeleteRoutine = async (id: number) => {
    await deleteRoutine(id);
    setRoutines((prev) => prev.filter((r) => r.id !== id));
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <View>
            <Text style={styles.kicker}>ATHLETE</Text>
            <Text style={styles.heading}>{user?.name ?? 'Athlete'}</Text>
            <Text style={styles.email}>{user?.email}</Text>
          </View>
          <IconButton
            icon="log-out-outline"
            variant="danger"
            size="md"
            accessibilityLabel="Sign out"
            onPress={() => void signOut()}
          />
        </View>

        {profile && (
          <View style={styles.summaryCard}>
            <View style={styles.rowItem}>
              <Text style={styles.rowLabel}>Primary Goal</Text>
              <Text style={styles.rowValue}>{formatGoalLabel(profile.goal)}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.rowItem}>
              <Text style={styles.rowLabel}>Secondary Goal</Text>
              <Text style={styles.rowValue}>{formatGoalLabel(profile.secondary_goal)}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.rowItem}>
              <Text style={styles.rowLabel}>Level & Gear</Text>
              <Text style={styles.rowValue}>
                {formatGoalLabel(profile.level)} • {formatGoalLabel(profile.equipment)}
              </Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.rowItem}>
              <Text style={styles.rowLabel}>Schedule</Text>
              <Text style={styles.rowValue}>
                {profile.days_per_week} days/wk • {profile.default_minutes} min
              </Text>
            </View>
            {profile.limitations && profile.limitations.length > 0 && (
              <>
                <View style={styles.divider} />
                <View style={styles.rowItem}>
                  <Text style={styles.rowLabel}>Excluded</Text>
                  <Text style={styles.rowValue}>
                    {profile.limitations.map(formatGoalLabel).join(', ')}
                  </Text>
                </View>
              </>
            )}
          </View>
        )}

        <Pressable
          onPress={() => router.push('/profile-edit')}
          style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
        >
          <Ionicons name="create-outline" size={20} color={COLORS.obsidianText} />
          <Text style={styles.primaryBtnText}>EDIT PROFILE</Text>
        </Pressable>

        <Pressable
          onPress={() => router.push('/availability')}
          style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
        >
          <Ionicons name="time-outline" size={20} color={COLORS.chalk} />
          <Text style={styles.secondaryBtnText}>Availability Windows</Text>
          <Ionicons name="chevron-forward" size={18} color={COLORS.concrete} />
        </Pressable>

        {routines.length > 0 && (
          <View style={styles.routinesSection}>
            <Text style={styles.sectionLabel}>SAVED ROUTINES</Text>
            {routines.map((r) => (
              <View key={r.id} style={styles.routineRow}>
                <View style={styles.routineInfo}>
                  <Text style={styles.routineName}>{r.name}</Text>
                  <Text style={styles.routineMeta}>{r.exercise_ids.length} exercises</Text>
                </View>
                <IconButton
                  icon="trash-outline"
                  variant="danger"
                  size="sm"
                  accessibilityLabel={`Delete ${r.name}`}
                  onPress={() => void handleDeleteRoutine(r.id)}
                />
              </View>
            ))}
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
  kicker: {
    color: COLORS.acidLime,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.4,
  },
  heading: { color: COLORS.chalk, fontSize: 28, fontFamily: FONTS.heading },
  email: { color: COLORS.concrete, fontSize: 13, fontFamily: FONTS.body, marginTop: 2 },
  summaryCard: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  rowLabel: { color: COLORS.concrete, fontSize: 13, fontFamily: FONTS.bodyMedium },
  rowValue: {
    color: COLORS.chalk,
    fontSize: 14,
    fontFamily: FONTS.bodyBold,
    textAlign: 'right',
    flexShrink: 1,
  },
  divider: { height: 1, backgroundColor: 'rgba(236, 237, 232, 0.08)' },
  primaryBtn: {
    minHeight: 58,
    backgroundColor: COLORS.acidLime,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  primaryBtnText: {
    color: COLORS.obsidianText,
    fontSize: 15,
    fontFamily: FONTS.heading,
    letterSpacing: 1.1,
  },
  secondaryBtn: {
    minHeight: 56,
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  secondaryBtnText: {
    flex: 1,
    color: COLORS.chalk,
    fontSize: 15,
    fontFamily: FONTS.bodySemi,
  },
  pressed: { opacity: 0.85 },
  routinesSection: { gap: SPACING.sm },
  sectionLabel: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.2,
  },
  routineRow: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  routineInfo: { flex: 1, gap: 2 },
  routineName: { color: COLORS.chalk, fontSize: 15, fontFamily: FONTS.bodyBold },
  routineMeta: { color: COLORS.concrete, fontSize: 12, fontFamily: FONTS.body },
});
