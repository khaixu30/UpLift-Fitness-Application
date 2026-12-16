import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, FONTS, RADIUS, SPACING } from '../../constants/theme';
import { IconButton } from '../../components/ui/IconButton';

const PRESET_MINUTES = [20, 30, 45, 60, 75, 90];
const FOCUS_OPTIONS: { label: string; sub: string; value: string | undefined }[] = [
  { label: 'Auto Split', sub: 'Best next focus for your goal', value: undefined },
  { label: 'Upper Body', sub: 'Chest, back, shoulders & arms', value: 'upper' },
  { label: 'Lower Body', sub: 'Quads, hamstrings, glutes & calves', value: 'lower' },
  { label: 'Chest & Triceps', sub: 'Pressing & arm extension', value: 'chest_triceps' },
  { label: 'Back & Biceps', sub: 'Rowing, pulldowns & curls', value: 'back_biceps' },
  { label: 'Shoulders & Arms', sub: 'Delts, biceps & triceps', value: 'shoulders_arms' },
  { label: 'Full Body', sub: 'Balanced compound session', value: 'full_body' },
  { label: 'Core & Conditioning', sub: 'Abs, cardio & stamina', value: 'cardio' },
  { label: 'Mobility', sub: 'Flexibility & recovery', value: 'mobility' },
];

export default function GenerateScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ initialMinutes?: string }>();
  const parsedInitial = Number(params.initialMinutes);
  const [step, setStep] = useState<0 | 1>(0);
  const [minutes, setMinutes] = useState<number>(
    Number.isFinite(parsedInitial) && parsedInitial >= 5 ? parsedInitial : 45,
  );
  const [focus, setFocus] = useState<string | undefined>(undefined);

  const stepMinutes = (delta: number) => {
    setMinutes((prev) => Math.max(5, Math.min(180, prev + delta)));
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topSection}>
        <View style={styles.stepBars}>
          <View style={[styles.stepBar, styles.stepBarActive]} />
          <View style={[styles.stepBar, step === 1 && styles.stepBarActive]} />
        </View>

        <View style={styles.navRow}>
          <IconButton
            icon="arrow-back"
            variant="secondary"
            size="sm"
            accessibilityLabel="Back"
            onPress={() => {
              if (step === 1) setStep(0);
              else router.back();
            }}
          />
          <Text style={styles.kicker}>STEP {step + 1} OF 2</Text>
          <View style={styles.spacer} />
        </View>
      </View>

      {step === 0 ? (
        <View style={styles.centerBody}>
          <View style={styles.titleBlock}>
            <Text style={styles.heading}>How much time do you have?</Text>
            <Text style={styles.sub}>We fit exercises cleanly inside your time budget.</Text>
          </View>

          <View style={styles.stepperCard}>
            <IconButton
              icon="remove"
              variant="ghost"
              size="lg"
              accessibilityLabel="Decrease minutes"
              onPress={() => stepMinutes(-5)}
            />
            <View style={styles.readout}>
              <Text style={styles.readoutNum}>{minutes}</Text>
              <Text style={styles.readoutLabel}>MINUTES</Text>
            </View>
            <IconButton
              icon="add"
              variant="ghost"
              size="lg"
              accessibilityLabel="Increase minutes"
              onPress={() => stepMinutes(5)}
            />
          </View>

          <View style={styles.presetGrid}>
            {PRESET_MINUTES.map((preset) => {
              const active = minutes === preset;
              return (
                <Pressable
                  key={preset}
                  onPress={() => setMinutes(preset)}
                  style={[styles.presetTile, active && styles.presetTileActive]}
                >
                  <Text style={[styles.presetText, active && styles.presetTextActive]}>
                    {preset}m
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
          <View style={styles.titleBlock}>
            <Text style={styles.heading}>Choose session focus</Text>
            <Text style={styles.sub}>
              Auto Split rotates your training split based on muscle recovery.
            </Text>
          </View>

          <View style={styles.focusList}>
            {FOCUS_OPTIONS.map((opt) => {
              const active = focus === opt.value;
              return (
                <Pressable
                  key={opt.label}
                  onPress={() => setFocus(opt.value)}
                  style={[styles.focusCard, active && styles.focusCardActive]}
                >
                  <View style={styles.focusTextWrap}>
                    <Text style={[styles.focusTitle, active && styles.focusTitleActive]}>
                      {opt.label}
                    </Text>
                    <Text style={[styles.focusSub, active && styles.focusSubActive]}>
                      {opt.sub}
                    </Text>
                  </View>
                  {active && (
                    <Ionicons name="checkmark-circle" size={22} color={COLORS.obsidianText} />
                  )}
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      )}

      <View style={styles.footer}>
        {step === 1 && (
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
            style={({ pressed }) => [styles.visualizeBtn, pressed && styles.pressed]}
          >
            <Ionicons name="analytics-outline" size={18} color={COLORS.acidLime} />
            <Text style={styles.visualizeText}>Visualize Algorithm</Text>
          </Pressable>
        )}
        <Pressable
          onPress={() => {
            if (step === 0) {
              setStep(1);
            } else {
              router.push({
                pathname: '/workout/plan',
                params: {
                  minutes: String(minutes),
                  ...(focus ? { focus } : {}),
                },
              });
            }
          }}
          style={({ pressed }) => [styles.proceedBtn, pressed && styles.pressed]}
        >
          <Text style={styles.proceedText}>{step === 0 ? 'PROCEED' : 'BUILD WORKOUT'}</Text>
          <Ionicons
            name={step === 0 ? 'arrow-forward' : 'flash'}
            size={22}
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
  },
  topSection: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.md, gap: SPACING.md },
  stepBars: { flexDirection: 'row', gap: SPACING.xs },
  stepBar: {
    flex: 1,
    height: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.deepMoss,
  },
  stepBarActive: { backgroundColor: COLORS.acidLime },
  navRow: {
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
  spacer: { width: 42 },
  centerBody: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
    justifyContent: 'center',
    gap: SPACING.lg,
  },
  scrollBody: {
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  titleBlock: { gap: SPACING.xs },
  heading: {
    color: COLORS.chalk,
    fontSize: 28,
    fontFamily: FONTS.heading,
    lineHeight: 34,
  },
  sub: { color: COLORS.concrete, fontSize: 14, fontFamily: FONTS.body, lineHeight: 20 },
  stepperCard: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  readout: { alignItems: 'center' },
  readoutNum: {
    color: COLORS.acidLime,
    fontSize: 48,
    fontFamily: FONTS.heading,
    fontVariant: ['tabular-nums'],
  },
  readoutLabel: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.4,
  },
  presetGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  presetTile: {
    width: '31.5%',
    minHeight: 54,
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetTileActive: { backgroundColor: COLORS.acidLime },
  presetText: {
    color: COLORS.chalk,
    fontSize: 16,
    fontFamily: FONTS.bodyBold,
    fontVariant: ['tabular-nums'],
  },
  presetTextActive: { color: COLORS.obsidianText },
  focusList: { gap: SPACING.sm },
  focusCard: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  focusCardActive: { backgroundColor: COLORS.acidLime },
  focusTextWrap: { flex: 1, gap: 2 },
  focusTitle: { color: COLORS.chalk, fontSize: 16, fontFamily: FONTS.bodyBold },
  focusTitleActive: { color: COLORS.obsidianText },
  focusSub: { color: COLORS.concrete, fontSize: 12, fontFamily: FONTS.body },
  focusSubActive: { color: COLORS.obsidianText, opacity: 0.8 },
  footer: { padding: SPACING.lg, paddingTop: SPACING.sm, gap: SPACING.sm },
  visualizeBtn: {
    minHeight: 46,
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  visualizeText: {
    color: COLORS.acidLime,
    fontSize: 13,
    fontFamily: FONTS.bodyBold,
  },
  proceedBtn: {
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
  pressed: { opacity: 0.85 },
});
