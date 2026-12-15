import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '../../constants/theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

type Variant = 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger';
type Size = 'sm' | 'md' | 'lg' | 'wide';

interface IconButtonProps {
  icon: IconName;
  onPress: () => void;
  variant?: Variant;
  size?: Size;
  iconSize?: number;
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
}

const SIZE_MAP: Record<Size, ViewStyle> = {
  sm: { width: 42, height: 42, borderRadius: RADIUS.sm },
  md: { width: 52, height: 52, borderRadius: RADIUS.md },
  lg: { width: 62, height: 62, borderRadius: RADIUS.md },
  wide: { minHeight: 58, flex: 1, borderRadius: RADIUS.md },
};

export function IconButton({
  icon,
  onPress,
  variant = 'secondary',
  size = 'md',
  iconSize,
  disabled = false,
  loading = false,
  accessibilityLabel,
  style,
}: IconButtonProps) {
  const iconColor =
    variant === 'primary'
      ? COLORS.obsidianText
      : variant === 'outline'
        ? COLORS.acidLime
        : variant === 'danger'
          ? COLORS.danger
          : COLORS.chalk;

  const resolvedIconSize = iconSize ?? (size === 'sm' ? 18 : size === 'lg' || size === 'wide' ? 26 : 22);

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.base,
        SIZE_MAP[size],
        styles[variant],
        (disabled || loading) && styles.disabled,
        pressed && !disabled && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={iconColor} size="small" />
      ) : (
        <Ionicons name={icon} size={resolvedIconSize} color={iconColor} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    backgroundColor: COLORS.acidLime,
  },
  secondary: {
    backgroundColor: COLORS.deepMoss,
    borderWidth: 1,
    borderColor: 'rgba(236, 237, 232, 0.14)',
  },
  ghost: {
    backgroundColor: COLORS.obsidian,
  },
  outline: {
    backgroundColor: COLORS.deepMoss,
    borderWidth: 1.5,
    borderColor: COLORS.acidLime,
  },
  danger: {
    backgroundColor: COLORS.deepMoss,
    borderWidth: 1,
    borderColor: 'rgba(224, 96, 85, 0.35)',
  },
  disabled: {
    opacity: 0.35,
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.97 }],
  },
});
