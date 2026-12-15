import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SPACING } from '../constants/theme';
import { PillSelector, type PillOption } from './ui/PillSelector';
import { IconButton } from './ui/IconButton';
import type { Equipment, GoalCode, Level, MuscleGroup, Profile } from '../types/Schema';
import type { ProfileUpdateInput } from '../api/profile';

const GOAL_OPTIONS: PillOption<GoalCode>[] = [
  { label: 'Strength', value: 'strength', sublabel: '4×4–6 • 150s', icon: 'barbell' },
  { label: 'Hypertrophy', value: 'hypertrophy', sublabel: '4×8–12 • 90s', icon: 'body' },
  { label: 'Fat Loss', value: 'fat_loss', sublabel: '3×12–15 • 45s', icon: 'flame' },
  { label: 'Endurance', value: 'endurance', sublabel: '3×15–20 • 30s', icon: 'pulse' },
  { label: 'Mobility', value: 'mobility', sublabel: '2×8–10 • 20s', icon: 'walk' },
  { label: 'General Fit', value: 'general_fitness', sublabel: '3×10–12 • 60s', icon: 'fitness' },
];

const LEVEL_OPTIONS: PillOption<Level>[] = [
  { label: 'Beginner', value: 'beginner', icon: 'leaf' },
  { label: 'Intermediate', value: 'intermediate', icon: 'flash' },
  { label: 'Advanced', value: 'advanced', icon: 'trophy' },
];

const EQUIPMENT_OPTIONS: PillOption<Equipment>[] = [
  { label: 'Bodyweight', value: 'none', icon: 'accessibility' },
  { label: 'Dumbbells', value: 'dumbbells', icon: 'barbell-outline' },
  { label: 'Full Gym', value: 'gym', icon: 'barbell' },
];

const LIMITATION_OPTIONS: PillOption<MuscleGroup>[] = [
  { label: 'Legs', value: 'legs' },
  { label: 'Back', value: 'back' },
  { label: 'Chest', value: 'chest' },
  { label: 'Shoulders', value: 'shoulders' },
  { label: 'Arms', value: 'arms' },
  { label: 'Core', value: 'core' },
  { label: 'Full Body', value: 'full_body' },
];

const MINUTE_PRESETS = [15, 20, 30, 45, 60, 90];
const DAY_COUNTS = [1, 2, 3, 4, 5, 6, 7];

interface ProfileFormProps {
  initial?: Profile | null;
  saving?: boolean;
  onSave: (data: ProfileUpdateInput) => Promise<void> | void;
}

export function ProfileForm({ initial, saving = false, onSave }: ProfileFormProps) {
  const [goal, setGoal] = useState<GoalCode>(initial?.goal ?? 'hypertrophy');
  const [secondaryGoal, setSecondaryGoal] = useState<GoalCode | null>(
    initial?.secondary_goal ?? null,
  );
  const [level, setLevel] = useState<Level>(initial?.level ?? 'beginner');
  const [equipment, setEquipment] = useState<Equipment>(initial?.equipment ?? 'none');
  const [minutes, setMinutes] = useState<number>(initial?.default_minutes ?? 30);
  const [daysPerWeek, setDaysPerWeek] = useState<number>(initial?.days_per_week ?? 3);
  const [limitations, setLimitations] = useState<MuscleGroup[]>(initial?.limitations ?? []);

  const handleSelectPrimaryGoal = (next: GoalCode) => {
    setGoal(next);
    if (secondaryGoal === next) setSecondaryGoal(null);
  };

  const toggleSecondary = (val: GoalCode) => {
    setSecondaryGoal((prev) => (prev === val ? null : val));
  };

  const toggleLimitation = (val: MuscleGroup) => {
    setLimitations((prev) =>
      prev.includes(val) ? prev.filter((item) => item !== val) : [...prev, val],
    );
  };

  const secondaryOptions = GOAL_OPTIONS.filter((o) => o.value !== goal);

  return (
    <View style={styles.container}>
      <View style={styles.section}>
        <Text style={styles.label}>PRIMARY GOAL</Text>
        <PillSelector options={GOAL_OPTIONS} selected={goal} onSelect={handleSelectPrimaryGoal} columns={2} />
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>SECONDARY GOAL (OPTIONAL)</Text>
        <PillSelector
          options={secondaryOptions}
          selected={secondaryGoal}
          onSelect={toggleSecondary}
          columns={2}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>EXPERIENCE</Text>
        <PillSelector options={LEVEL_OPTIONS} selected={level} onSelect={setLevel} columns={3} />
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>EQUIPMENT</Text>
        <PillSelector options={EQUIPMENT_OPTIONS} selected={equipment} onSelect={setEquipment} columns={3} />
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>DEFAULT SESSION DURATION</Text>
        <View style={styles.stepperCard}>
          <IconButton
            icon="remove"
            variant="ghost"
            size="md"
            accessibilityLabel="Decrease default minutes"
            onPress={() => setMinutes((m) => Math.max(5, m - 5))}
          />
          <View style={styles.readout}>
            <Text style={styles.readoutNum}>{minutes}</Text>
            <Text style={styles.readoutUnit}>MIN</Text>
          </View>
          <IconButton
            icon="add"
            variant="ghost"
            size="md"
            accessibilityLabel="Increase default minutes"
            onPress={() => setMinutes((m) => Math.min(180, m + 5))}
          />
        </View>
        <View style={styles.chipRow}>
          {MINUTE_PRESETS.map((m) => {
            const active = minutes === m;
            return (
              <Pressable
                key={m}
                onPress={() => setMinutes(m)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{m}m</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>DAYS PER WEEK</Text>
        <View style={styles.chipRow}>
          {DAY_COUNTS.map((d) => {
            const active = daysPerWeek === d;
            return (
              <Pressable
                key={d}
                onPress={() => setDaysPerWeek(d)}
                style={[styles.dayTile, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{d}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.labelRow}>
          <Text style={styles.label}>EXCLUDE MUSCLES (OPTIONAL)</Text>
          {limitations.length > 0 && (
            <Pressable onPress={() => setLimitations([])} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={COLORS.concrete} />
            </Pressable>
          )}
        </View>
        <PillSelector
          options={LIMITATION_OPTIONS}
          selected={limitations}
          onSelect={toggleLimitation}
          columns={3}
        />
      </View>

      <IconButton
        icon="checkmark"
        variant="primary"
        size="wide"
        iconSize={28}
        loading={saving}
        accessibilityLabel="Save profile settings"
        onPress={() =>
          onSave({
            goal,
            secondary_goal: secondaryGoal,
            level,
            equipment,
            default_minutes: minutes,
            days_per_week: daysPerWeek,
            limitations,
          })
        }
        style={styles.saveBtn}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: SPACING.lg },
  section: { gap: SPACING.sm },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.2,
  },
  stepperCard: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  readout: { alignItems: 'center' },
  readoutNum: {
    color: COLORS.acidLime,
    fontSize: 32,
    fontFamily: FONTS.heading,
    fontVariant: ['tabular-nums'],
  },
  readoutUnit: {
    color: COLORS.concrete,
    fontSize: 10,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.2,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  chip: {
    flex: 1,
    minWidth: '14%',
    minHeight: 44,
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayTile: {
    flex: 1,
    minHeight: 46,
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: COLORS.acidLime },
  chipText: {
    color: COLORS.chalk,
    fontSize: 14,
    fontFamily: FONTS.bodyBold,
    fontVariant: ['tabular-nums'],
  },
  chipTextActive: { color: COLORS.obsidianText },
  saveBtn: { marginTop: SPACING.xs },
});
