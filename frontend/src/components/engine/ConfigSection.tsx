import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SPACING } from '../../constants/theme';
import type { EngineConfig } from '../../types/EngineTrace';
import type { Equipment, GoalCode, Level } from '../../types/Schema';

const GOAL_OPTIONS: { value: GoalCode; label: string }[] = [
  { value: 'strength', label: 'Strength' },
  { value: 'hypertrophy', label: 'Hypertrophy' },
  { value: 'fat_loss', label: 'Fat Loss' },
  { value: 'endurance', label: 'Endurance' },
  { value: 'mobility', label: 'Mobility' },
  { value: 'general_fitness', label: 'General' },
];

const MINUTE_OPTIONS = [15, 20, 30, 45, 60, 75, 90];

const FOCUS_OPTIONS: { value: string | undefined; label: string }[] = [
  { value: undefined, label: 'Auto Split' },
  { value: 'full_body', label: 'Full Body' },
  { value: 'upper', label: 'Upper' },
  { value: 'lower', label: 'Lower' },
  { value: 'push', label: 'Push' },
  { value: 'pull', label: 'Pull' },
  { value: 'chest_triceps', label: 'Chest & Tri' },
  { value: 'back_biceps', label: 'Back & Bi' },
  { value: 'shoulders_arms', label: 'Shoulders & Arms' },
  { value: 'core', label: 'Core' },
  { value: 'cardio', label: 'Cardio' },
  { value: 'mobility', label: 'Mobility' },
];

const EQUIPMENT_OPTIONS: { value: Equipment; label: string }[] = [
  { value: 'none', label: 'Bodyweight' },
  { value: 'dumbbells', label: 'Dumbbells' },
  { value: 'gym', label: 'Full Gym' },
];

const LEVEL_OPTIONS: { value: Level; label: string }[] = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
];

function formatLabel(value?: string | null): string {
  if (!value) return 'None';
  return value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export interface EngineDraftParams {
  minutes: number;
  focus?: string;
  goal: GoalCode;
  secondary_goal: GoalCode | null;
  equipment: Equipment;
  level: Level;
}

interface ConfigSectionProps {
  config: EngineConfig | null;
  draft: EngineDraftParams;
  isModified: boolean;
  loading: boolean;
  onChangeDraft: (patch: Partial<EngineDraftParams>) => void;
  onResetToProfile: () => void;
}

export function ConfigSection({
  config,
  draft,
  isModified,
  loading,
  onChangeDraft,
  onResetToProfile,
}: ConfigSectionProps) {
  const [editing, setEditing] = useState(false);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <Text style={styles.kicker}>SECTION A • CONFIGURATION & FILTERING</Text>
          <Text style={styles.title}>User Profile & Constraints</Text>
        </View>
        <View style={styles.headerActions}>
          {isModified && (
            <Pressable onPress={onResetToProfile} style={styles.resetBtn}>
              <Text style={styles.resetText}>Reset</Text>
            </Pressable>
          )}
          <Pressable
            onPress={() => setEditing((v) => !v)}
            style={[styles.tuneBtn, editing && styles.tuneBtnActive]}
          >
            <Ionicons
              name={editing ? 'chevron-up' : 'options-outline'}
              size={15}
              color={editing ? COLORS.obsidianText : COLORS.acidLime}
            />
            <Text style={[styles.tuneText, editing && styles.tuneTextActive]}>
              {editing ? 'Done' : 'Tune'}
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.metricsGrid}>
        <MetricCell label="PRIMARY GOAL" value={formatLabel(config?.goal ?? draft.goal)} accent />
        <MetricCell
          label="SECONDARY"
          value={formatLabel(config?.secondary_goal ?? draft.secondary_goal)}
        />
        <MetricCell label="CAPACITY (W)" value={`${config?.minutes ?? draft.minutes} min`} accent />
        <MetricCell
          label="FOCUS"
          value={formatLabel(config?.resolved_focus ?? draft.focus ?? 'Auto Split')}
        />
        <MetricCell label="LEVEL" value={formatLabel(config?.level ?? draft.level)} />
        <MetricCell label="EQUIPMENT" value={formatLabel(config?.equipment ?? draft.equipment)} />
      </View>

      {config && (
        <View style={styles.funnelBox}>
          <View style={styles.funnelStep}>
            <Text style={styles.funnelNum}>{config.all_allowed_count}</Text>
            <Text style={styles.funnelLabel}>Allowed</Text>
          </View>
          <Ionicons name="arrow-forward" size={12} color={COLORS.concrete} />
          <View style={styles.funnelStep}>
            <Text style={styles.funnelNum}>
              {config.used_fallback_pool ? `${config.focus_filtered_count}→${config.candidate_count}` : config.candidate_count}
            </Text>
            <Text style={styles.funnelLabel}>
              {config.used_fallback_pool ? 'Fallback Pool' : 'Focus Pool'}
            </Text>
          </View>
          <Ionicons name="arrow-forward" size={12} color={COLORS.concrete} />
          <View style={styles.funnelStep}>
            <Text style={[styles.funnelNum, styles.acidText]}>≤ {config.max_items}</Text>
            <Text style={styles.funnelLabel}>Max Exercises (K)</Text>
          </View>
        </View>
      )}

      {config && (config.limitations.length > 0 || config.recent_muscles.length > 0) && (
        <View style={styles.constraintsWrap}>
          {config.limitations.length > 0 && (
            <View style={styles.constraintRow}>
              <Ionicons name="ban-outline" size={13} color={COLORS.danger} />
              <Text style={styles.constraintText}>
                Excluded limitations: {config.limitations.map(formatLabel).join(', ')}
              </Text>
            </View>
          )}
          {config.recent_muscles.length > 0 && (
            <View style={styles.constraintRow}>
              <Ionicons name="time-outline" size={13} color={COLORS.acidLime} />
              <Text style={styles.constraintText}>
                48h recovery penalty (÷2 score):{' '}
                {config.recent_muscles.map(formatLabel).join(', ')}
              </Text>
            </View>
          )}
        </View>
      )}

      {editing && (
        <View style={styles.editorBox}>
          <Text style={styles.editorLabel}>GOAL SCORING</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.chipRow}>
              {GOAL_OPTIONS.map((g) => {
                const active = draft.goal === g.value;
                return (
                  <Pressable
                    key={g.value}
                    disabled={loading}
                    onPress={() =>
                      onChangeDraft({
                        goal: g.value,
                        secondary_goal:
                          draft.secondary_goal === g.value ? null : draft.secondary_goal,
                      })
                    }
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {g.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <Text style={styles.editorLabel}>SECONDARY GOAL (OPTIONAL)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.chipRow}>
              <Pressable
                disabled={loading}
                onPress={() => onChangeDraft({ secondary_goal: null })}
                style={[styles.chip, draft.secondary_goal === null && styles.chipActive]}
              >
                <Text
                  style={[
                    styles.chipText,
                    draft.secondary_goal === null && styles.chipTextActive,
                  ]}
                >
                  None
                </Text>
              </Pressable>
              {GOAL_OPTIONS.filter((g) => g.value !== draft.goal).map((g) => {
                const active = draft.secondary_goal === g.value;
                return (
                  <Pressable
                    key={g.value}
                    disabled={loading}
                    onPress={() => onChangeDraft({ secondary_goal: g.value })}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {g.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <Text style={styles.editorLabel}>TIME CAPACITY (W)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.chipRow}>
              {MINUTE_OPTIONS.map((m) => {
                const active = draft.minutes === m;
                return (
                  <Pressable
                    key={m}
                    disabled={loading}
                    onPress={() => onChangeDraft({ minutes: m })}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{m}m</Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <Text style={styles.editorLabel}>MUSCLE FOCUS</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.chipRow}>
              {FOCUS_OPTIONS.map((f) => {
                const active = draft.focus === f.value;
                return (
                  <Pressable
                    key={f.label}
                    disabled={loading}
                    onPress={() => onChangeDraft({ focus: f.value })}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {f.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <View style={styles.twoColRow}>
            <View style={styles.halfCol}>
              <Text style={styles.editorLabel}>EQUIPMENT</Text>
              <View style={styles.wrapRow}>
                {EQUIPMENT_OPTIONS.map((eq) => {
                  const active = draft.equipment === eq.value;
                  return (
                    <Pressable
                      key={eq.value}
                      disabled={loading}
                      onPress={() => onChangeDraft({ equipment: eq.value })}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {eq.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <View style={styles.halfCol}>
              <Text style={styles.editorLabel}>EXPERIENCE</Text>
              <View style={styles.wrapRow}>
                {LEVEL_OPTIONS.map((lv) => {
                  const active = draft.level === lv.value;
                  return (
                    <Pressable
                      key={lv.value}
                      disabled={loading}
                      onPress={() => onChangeDraft({ level: lv.value })}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {lv.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

function MetricCell({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <View style={styles.metricCell}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, accent && styles.acidText]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  titleWrap: { flex: 1, gap: 2 },
  kicker: {
    color: COLORS.acidLime,
    fontSize: 10,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.2,
  },
  title: {
    color: COLORS.chalk,
    fontSize: 18,
    fontFamily: FONTS.headingSemi,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  resetBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.obsidian,
  },
  resetText: {
    color: COLORS.concrete,
    fontSize: 12,
    fontFamily: FONTS.bodySemi,
  },
  tuneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.obsidian,
  },
  tuneBtnActive: {
    backgroundColor: COLORS.acidLime,
  },
  tuneText: {
    color: COLORS.acidLime,
    fontSize: 12,
    fontFamily: FONTS.bodyBold,
  },
  tuneTextActive: {
    color: COLORS.obsidianText,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  metricCell: {
    width: '31.5%',
    minWidth: 96,
    flexGrow: 1,
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 2,
  },
  metricLabel: {
    color: COLORS.concrete,
    fontSize: 9,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 0.8,
  },
  metricValue: {
    color: COLORS.chalk,
    fontSize: 13,
    fontFamily: FONTS.bodyBold,
  },
  acidText: {
    color: COLORS.acidLime,
  },
  funnelBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  funnelStep: {
    alignItems: 'center',
  },
  funnelNum: {
    color: COLORS.chalk,
    fontSize: 14,
    fontFamily: FONTS.bodyBold,
    fontVariant: ['tabular-nums'],
  },
  funnelLabel: {
    color: COLORS.concrete,
    fontSize: 10,
    fontFamily: FONTS.bodyMedium,
  },
  constraintsWrap: {
    gap: 4,
    paddingTop: 2,
  },
  constraintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  constraintText: {
    color: COLORS.concrete,
    fontSize: 12,
    fontFamily: FONTS.body,
    flex: 1,
  },
  editorBox: {
    borderTopWidth: 1,
    borderTopColor: COLORS.obsidian,
    paddingTop: SPACING.sm,
    gap: SPACING.xs,
  },
  editorLabel: {
    color: COLORS.concrete,
    fontSize: 10,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 0.9,
    marginTop: 4,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 6,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  twoColRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  halfCol: {
    flex: 1,
    minWidth: 150,
    gap: 4,
  },
  chip: {
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipActive: {
    backgroundColor: COLORS.acidLime,
  },
  chipText: {
    color: COLORS.chalk,
    fontSize: 12,
    fontFamily: FONTS.bodySemi,
  },
  chipTextActive: {
    color: COLORS.obsidianText,
    fontFamily: FONTS.bodyBold,
  },
});
