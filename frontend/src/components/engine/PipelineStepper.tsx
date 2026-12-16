import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS } from '../../constants/theme';

const STAGES = [
  { id: 0, label: 'Profile & Goals', short: '1. Profile' },
  { id: 1, label: 'Exercise Filtering', short: '2. Filter' },
  { id: 2, label: 'Candidate Pool', short: '3. Pool' },
  { id: 3, label: 'Knapsack DP', short: '4. DP Matrix' },
  { id: 4, label: 'Backtracking', short: '5. Backtrack' },
  { id: 5, label: 'Optimized Workout', short: '6. Workout' },
] as const;

interface PipelineStepperProps {
  activeStage: 0 | 1 | 2 | 3 | 4 | 5;
  onJumpStage?: (stage: 0 | 1 | 2 | 3 | 4 | 5) => void;
}

export function PipelineStepper({ activeStage, onJumpStage }: PipelineStepperProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {STAGES.map((stage, idx) => {
        const isActive = stage.id === activeStage;
        const isDone = stage.id < activeStage;
        return (
          <React.Fragment key={stage.id}>
            <Pressable
              onPress={() => onJumpStage?.(stage.id)}
              style={[
                styles.node,
                isDone && styles.nodeDone,
                isActive && styles.nodeActive,
              ]}
            >
              <Text
                style={[
                  styles.nodeText,
                  isDone && styles.nodeTextDone,
                  isActive && styles.nodeTextActive,
                ]}
              >
                {stage.short}
              </Text>
            </Pressable>
            {idx < STAGES.length - 1 && (
              <Ionicons
                name="arrow-forward"
                size={12}
                color={isDone ? COLORS.acidLime : COLORS.concrete}
              />
            )}
          </React.Fragment>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  node: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  nodeDone: {
    backgroundColor: 'rgba(181, 211, 52, 0.16)',
  },
  nodeActive: {
    backgroundColor: COLORS.acidLime,
  },
  nodeText: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.bodySemi,
  },
  nodeTextDone: {
    color: COLORS.acidLime,
  },
  nodeTextActive: {
    color: COLORS.obsidianText,
    fontFamily: FONTS.bodyBold,
  },
});
