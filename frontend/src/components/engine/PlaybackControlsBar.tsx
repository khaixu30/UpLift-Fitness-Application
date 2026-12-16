import React, { useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SPACING } from '../../constants/theme';
import type { PlaybackSpeed } from '../../types/EngineTrace';

const SPEEDS: PlaybackSpeed[] = [0.5, 1, 2, 4];

interface PlaybackControlsBarProps {
  currentStep: number;
  totalSteps: number;
  isPlaying: boolean;
  speed: PlaybackSpeed;
  phaseIndices: {
    dpStart: number;
    backtrackStart: number;
    completeStart: number;
  };
  onPlay: () => void;
  onPause: () => void;
  onReplay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (step: number) => void;
  onChangeSpeed: (s: PlaybackSpeed) => void;
}

export function PlaybackControlsBar({
  currentStep,
  totalSteps,
  isPlaying,
  speed,
  phaseIndices,
  onPlay,
  onPause,
  onReplay,
  onPrev,
  onNext,
  onSeek,
  onChangeSpeed,
}: PlaybackControlsBarProps) {
  const [barWidth, setBarWidth] = useState(1);

  const progress =
    totalSteps > 1 ? Math.min(1, Math.max(0, currentStep / (totalSteps - 1))) : totalSteps === 1 ? 1 : 0;

  const handleBarLayout = (e: LayoutChangeEvent) => {
    setBarWidth(Math.max(1, e.nativeEvent.layout.width));
  };

  const handleScrub = (locationX: number) => {
    if (totalSteps <= 1) return;
    const ratio = Math.max(0, Math.min(1, locationX / barWidth));
    onSeek(Math.round(ratio * (totalSteps - 1)));
  };

  const isAtEnd = totalSteps > 0 && currentStep >= totalSteps - 1;
  const playLabel = isPlaying
    ? 'Pause'
    : currentStep > 0 && !isAtEnd
      ? 'Resume'
      : 'Start';

  return (
    <View style={styles.deck}>
      <View style={styles.topRow}>
        <Text style={styles.counter}>
          EVENT {totalSteps > 0 ? currentStep + 1 : 0} / {totalSteps}
        </Text>
        <View style={styles.jumpRow}>
          <Pressable onPress={() => onSeek(phaseIndices.dpStart)} style={styles.jumpPill}>
            <Text style={styles.jumpText}>DP</Text>
          </Pressable>
          <Pressable onPress={() => onSeek(phaseIndices.backtrackStart)} style={styles.jumpPill}>
            <Text style={styles.jumpText}>Backtrack</Text>
          </Pressable>
          <Pressable onPress={() => onSeek(phaseIndices.completeStart)} style={styles.jumpPill}>
            <Text style={styles.jumpText}>Final</Text>
          </Pressable>
        </View>
      </View>

      <Pressable
        onLayout={handleBarLayout}
        onPress={(e) => handleScrub(e.nativeEvent.locationX)}
        accessibilityLabel="Playback timeline scrubber"
        style={styles.trackHitArea}
      >
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>
      </Pressable>

      <View style={styles.controlsRow}>
        <View style={styles.transportGroup}>
          <Pressable
            onPress={onReplay}
            disabled={totalSteps === 0}
            accessibilityLabel="Replay"
            style={[styles.iconBtn, totalSteps === 0 && styles.disabled]}
          >
            <Ionicons name="refresh" size={18} color={COLORS.chalk} />
          </Pressable>

          <Pressable
            onPress={onPrev}
            disabled={currentStep <= 0}
            accessibilityLabel="Previous step"
            style={[styles.iconBtn, currentStep <= 0 && styles.disabled]}
          >
            <Ionicons name="play-skip-back" size={18} color={COLORS.chalk} />
          </Pressable>

          <Pressable
            onPress={isPlaying ? onPause : onPlay}
            disabled={totalSteps === 0}
            accessibilityLabel={playLabel}
            style={[styles.playBtn, totalSteps === 0 && styles.disabled]}
          >
            <Ionicons
              name={isPlaying ? 'pause' : 'play'}
              size={18}
              color={COLORS.obsidianText}
            />
            <Text style={styles.playText}>{playLabel}</Text>
          </Pressable>

          <Pressable
            onPress={onNext}
            disabled={totalSteps === 0 || currentStep >= totalSteps - 1}
            accessibilityLabel="Next step"
            style={[
              styles.iconBtn,
              (totalSteps === 0 || currentStep >= totalSteps - 1) && styles.disabled,
            ]}
          >
            <Ionicons name="play-skip-forward" size={18} color={COLORS.chalk} />
          </Pressable>
        </View>

        <View style={styles.speedRow}>
          {SPEEDS.map((s) => {
            const active = speed === s;
            return (
              <Pressable
                key={s}
                onPress={() => onChangeSpeed(s)}
                style={[styles.speedPill, active && styles.speedPillActive]}
              >
                <Text style={[styles.speedText, active && styles.speedTextActive]}>
                  {s}x
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  deck: {
    backgroundColor: COLORS.deepMoss,
    borderTopWidth: 1,
    borderTopColor: 'rgba(236, 237, 232, 0.1)',
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.sm,
    gap: 6,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  counter: {
    color: COLORS.chalk,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.8,
  },
  jumpRow: {
    flexDirection: 'row',
    gap: 6,
  },
  jumpPill: {
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  jumpText: {
    color: COLORS.concrete,
    fontSize: 10,
    fontFamily: FONTS.bodyBold,
  },
  trackHitArea: {
    paddingVertical: 6,
  },
  track: {
    height: 6,
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.pill,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: COLORS.acidLime,
    borderRadius: RADIUS.pill,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  transportGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.acidLime,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  playText: {
    color: COLORS.obsidianText,
    fontSize: 12,
    fontFamily: FONTS.bodyBold,
  },
  speedRow: {
    flexDirection: 'row',
    gap: 4,
  },
  speedPill: {
    height: 32,
    paddingHorizontal: 9,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speedPillActive: {
    backgroundColor: COLORS.acidLime,
  },
  speedText: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    fontVariant: ['tabular-nums'],
  },
  speedTextActive: {
    color: COLORS.obsidianText,
  },
  disabled: {
    opacity: 0.35,
  },
});
