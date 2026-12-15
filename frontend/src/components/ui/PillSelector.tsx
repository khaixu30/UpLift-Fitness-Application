import React from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SPACING } from '../../constants/theme';
import type { IconName } from './IconButton';

export type PillOption<T extends string> = {
  label: string;
  value: T;
  sublabel?: string;
  icon?: IconName;
};

export function PillSelector<T extends string>({
  options,
  selected,
  onSelect,
  columns = 2,
}: {
  options: PillOption<T>[];
  selected: T | T[] | null | undefined;
  onSelect: (val: T) => void;
  columns?: 1 | 2 | 3;
}) {
  const isSelected = (val: T) =>
    Array.isArray(selected) ? selected.includes(val) : selected === val;

  return (
    <View style={styles.grid}>
      {options.map((opt) => {
        const active = isSelected(opt.value);
        return (
          <Pressable
            key={opt.value}
            onPress={() => onSelect(opt.value)}
            style={({ pressed }) => [
              styles.pill,
              { width: columns === 1 ? '100%' : columns === 2 ? '48.5%' : '31.5%' },
              active && styles.pillActive,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.row}>
              {opt.icon && (
                <Ionicons
                  name={opt.icon}
                  size={18}
                  color={active ? COLORS.obsidianText : COLORS.acidLime}
                />
              )}
              <View style={styles.textWrap}>
                <Text style={[styles.label, active && styles.labelActive]} numberOfLines={1}>
                  {opt.label}
                </Text>
                {opt.sublabel && (
                  <Text style={[styles.sublabel, active && styles.sublabelActive]} numberOfLines={1}>
                    {opt.sublabel}
                  </Text>
                )}
              </View>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  pill: {
    minHeight: 56,
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(236, 237, 232, 0.08)',
  },
  pillActive: {
    backgroundColor: COLORS.acidLime,
    borderColor: COLORS.acidLime,
  },
  pressed: { opacity: 0.85 },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  textWrap: { flex: 1 },
  label: {
    color: COLORS.chalk,
    fontSize: 14,
    fontFamily: FONTS.bodySemi,
  },
  sublabel: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.body,
    marginTop: 2,
  },
  labelActive: {
    color: COLORS.obsidianText,
    fontFamily: FONTS.bodyBold,
  },
  sublabelActive: {
    color: COLORS.obsidianText,
    opacity: 0.8,
  },
});
