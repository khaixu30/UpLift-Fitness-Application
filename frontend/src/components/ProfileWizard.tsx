import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, FONTS, RADIUS, SPACING } from '../constants/theme';
import { PillSelector, type PillOption } from './ui/PillSelector';
import { IconButton } from './ui/IconButton';
import type { Equipment, GoalCode, Level, MuscleGroup, Profile } from '../types/Schema';
import type { ProfileUpdateInput } from '../api/profile';

const GOAL_OPTIONS: PillOption<GoalCode>[] = [
  { label: 'Strength', value: 'strength', sublabel: 'Heavy power', icon: 'barbell' },
  { label: 'Hypertrophy', value: 'hypertrophy', sublabel: 'Muscle growth', icon: 'body' },
  { label: 'Fat Loss', value: 'fat_loss', sublabel: 'Lean conditioning', icon: 'flame' },
  { label: 'Endurance', value: 'endurance', sublabel: 'Stamina & pace', icon: 'pulse' },
  { label: 'Mobility', value: 'mobility', sublabel: 'Joint range', icon: 'walk' },
  { label: 'General Fit', value: 'general_fitness', sublabel: 'Balanced health', icon: 'fitness' },
];

const LEVEL_OPTIONS: PillOption<Level>[] = [
  { label: 'Beginner', value: 'beginner', sublabel: 'Building foundations', icon: 'leaf' },
  { label: 'Intermediate', value: 'intermediate', sublabel: 'Consistent training', icon: 'flash' },
  { label: 'Advanced', value: 'advanced', sublabel: 'High-volume splits', icon: 'trophy' },
];

const EQUIPMENT_OPTIONS: PillOption<Equipment>[] = [
  { label: 'Bodyweight', value: 'none', sublabel: 'No gear needed', icon: 'accessibility' },
  { label: 'Dumbbells', value: 'dumbbells', sublabel: 'Home or studio', icon: 'barbell-outline' },
  { label: 'Full Gym', value: 'gym', sublabel: 'Barbells & machines', icon: 'barbell' },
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

const MINUTE_PRESETS = [20, 30, 45, 60];
const DAY_COUNTS = [1, 2, 3, 4, 5, 6, 7];

const STEPS = [
  { kicker: 'STEP 1 OF 4', title: 'What are your goals?', subtitle: 'Pick a primary focus and an optional secondary target.' },
  { kicker: 'STEP 2 OF 4', title: 'Level & equipment', subtitle: 'We tailor exercises and split structure to your setup.' },
  { kicker: 'STEP 3 OF 4', title: 'Weekly schedule', subtitle: 'Set your typical session length and weekly frequency.' },
  { kicker: 'STEP 4 OF 4', title: 'Any areas to avoid?', subtitle: 'Optional — exclude muscles recovering from injury.' },
];

interface ProfileWizardProps {
  initial?: Profile | null;
  saving?: boolean;
  error?: string | null;
  onCancel?: () => void;
  onComplete: (data: ProfileUpdateInput) => Promise<void> | void;
}

export function ProfileWizard({
  initial,
  saving = false,
  error = null,
  onCancel,
  onComplete,
}: ProfileWizardProps) {
  const [step, setStep] = useState(0);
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

  const secondaryOptions = GOAL_OPTIONS.filter((o) => o.value !== goal).map((o) => ({
    label: o.label,
    value: o.value,
    icon: o.icon,
  }));
  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topSection}>
        <View style={styles.stepBars}>
          {STEPS.map((_, idx) => (
            <View
              key={idx}
              style={[styles.stepBar, idx <= step && styles.stepBarActive]}
            />
          ))}
        </View>

        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={styles.kicker}>{current.kicker}</Text>
            <Text style={styles.heading}>{current.title}</Text>
            <Text style={styles.subtitle}>{current.subtitle}</Text>
          </View>
          {onCancel && (
            <IconButton
              icon="close"
              variant="secondary"
              size="sm"
              accessibilityLabel="Cancel editing"
              onPress={onCancel}
            />
          )}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        {step === 0 && (
          <View style={styles.stepContent}>
            <View style={styles.block}>
              <Text style={styles.label}>PRIMARY GOAL</Text>
              <PillSelector
                options={GOAL_OPTIONS}
                selected={goal}
                onSelect={handleSelectPrimaryGoal}
                columns={2}
              />
            </View>

            <View style={styles.block}>
              <Text style={styles.label}>SECONDARY GOAL (OPTIONAL)</Text>
              <PillSelector
                options={secondaryOptions}
                selected={secondaryGoal}
                onSelect={toggleSecondary}
                columns={2}
              />
            </View>
          </View>
        )}

        {step === 1 && (
          <View style={styles.stepContent}>
            <View style={styles.block}>
              <Text style={styles.label}>EXPERIENCE LEVEL</Text>
              <PillSelector
                options={LEVEL_OPTIONS}
                selected={level}
                onSelect={setLevel}
                columns={1}
              />
            </View>

            <View style={styles.block}>
              <Text style={styles.label}>AVAILABLE EQUIPMENT</Text>
              <PillSelector
                options={EQUIPMENT_OPTIONS}
                selected={equipment}
                onSelect={setEquipment}
                columns={1}
              />
            </View>
          </View>
        )}

        {step === 2 && (
          <View style={styles.stepContent}>
            <View style={styles.block}>
              <Text style={styles.label}>SESSION DURATION</Text>
              <View style={styles.stepperCard}>
                <IconButton
                  icon="remove"
                  variant="ghost"
                  size="lg"
                  accessibilityLabel="Decrease minutes"
                  onPress={() => setMinutes((m) => Math.max(5, m - 5))}
                />
                <View style={styles.readout}>
                  <Text style={styles.readoutNum}>{minutes}</Text>
                  <Text style={styles.readoutUnit}>MIN</Text>
                </View>
                <IconButton
                  icon="add"
                  variant="ghost"
                  size="lg"
                  accessibilityLabel="Increase minutes"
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
                      style={[styles.presetChip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{m}m</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.block}>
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
          </View>
        )}

        {step === 3 && (
          <View style={styles.stepContent}>
            <View style={styles.block}>
              <Text style={styles.label}>TAP MUSCLE GROUPS TO EXCLUDE</Text>
              <PillSelector
                options={LIMITATION_OPTIONS}
                selected={limitations}
                onSelect={toggleLimitation}
                columns={2}
              />
            </View>
          </View>
        )}

        {error && <Text style={styles.error}>{error}</Text>}
      </ScrollView>

      <View style={styles.footer}>
        {step > 0 && (
          <IconButton
            icon="arrow-back"
            variant="secondary"
            size="lg"
            accessibilityLabel="Previous step"
            onPress={() => setStep((s) => Math.max(0, s - 1))}
          />
        )}
        <Pressable
          onPress={() => {
            if (!isLast) {
              setStep((s) => Math.min(STEPS.length - 1, s + 1));
            } else {
              void onComplete({
                goal,
                secondary_goal: secondaryGoal,
                level,
                equipment,
                default_minutes: minutes,
                days_per_week: daysPerWeek,
                limitations,
              });
            }
          }}
          disabled={saving}
          style={({ pressed }) => [styles.proceedBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={isLast ? 'Save profile' : 'Proceed to next step'}
        >
          <Text style={styles.proceedText}>
            {saving ? 'SAVING...' : isLast ? 'SAVE PROFILE' : 'PROCEED'}
          </Text>
          <Ionicons
            name={isLast ? 'checkmark' : 'arrow-forward'}
            size={22}
            color={COLORS.obsidianText}
          />
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.obsidian },
  topSection: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.md, gap: SPACING.md },
  stepBars: { flexDirection: 'row', gap: SPACING.xs },
  stepBar: {
    flex: 1,
    height: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.deepMoss,
  },
  stepBarActive: { backgroundColor: COLORS.acidLime },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: SPACING.sm },
  headerText: { flex: 1, gap: 4 },
  kicker: {
    color: COLORS.acidLime,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.4,
  },
  heading: { color: COLORS.chalk, fontSize: 28, fontFamily: FONTS.heading, lineHeight: 34 },
  subtitle: { color: COLORS.concrete, fontSize: 13, fontFamily: FONTS.body, lineHeight: 19 },
  body: { padding: SPACING.lg, flexGrow: 1 },
  stepContent: { gap: SPACING.xl },
  block: { gap: SPACING.md },
  label: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.2,
  },
  stepperCard: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  readout: { alignItems: 'center' },
  readoutNum: {
    color: COLORS.acidLime,
    fontSize: 44,
    fontFamily: FONTS.heading,
    fontVariant: ['tabular-nums'],
  },
  readoutUnit: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.2,
  },
  chipRow: { flexDirection: 'row', gap: SPACING.sm },
  presetChip: {
    flex: 1,
    minHeight: 48,
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayTile: {
    flex: 1,
    minHeight: 52,
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: COLORS.acidLime },
  chipText: {
    color: COLORS.chalk,
    fontSize: 15,
    fontFamily: FONTS.bodyBold,
    fontVariant: ['tabular-nums'],
  },
  chipTextActive: { color: COLORS.obsidianText },
  error: {
    color: COLORS.danger,
    fontSize: 13,
    fontFamily: FONTS.bodyMedium,
    marginTop: SPACING.md,
  },
  footer: {
    flexDirection: 'row',
    gap: SPACING.sm,
    padding: SPACING.lg,
    paddingTop: SPACING.sm,
    alignItems: 'center',
  },
  proceedBtn: {
    flex: 1,
    minHeight: 60,
    backgroundColor: COLORS.acidLime,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  proceedText: {
    color: COLORS.obsidianText,
    fontSize: 16,
    fontFamily: FONTS.heading,
    letterSpacing: 1.2,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.985 }] },
});
