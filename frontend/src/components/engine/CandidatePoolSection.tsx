import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, FONTS, RADIUS, SPACING } from '../../constants/theme';
import type {
  CandidateStatus,
  CandidateVisualState,
  EngineCandidate,
} from '../../types/EngineTrace';

type FilterMode = 'all' | 'selected' | 'eligible' | 'rejected' | 'waiting';

interface CandidatePoolSectionProps {
  candidates: EngineCandidate[];
  candidateStates: Map<number, CandidateVisualState>;
  activeItemId: number | null;
}

const STATUS_META: Record<
  CandidateStatus,
  { label: string; bg: string; fg: string; border: string }
> = {
  waiting: {
    label: 'Waiting',
    bg: COLORS.obsidian,
    fg: COLORS.concrete,
    border: 'transparent',
  },
  evaluating: {
    label: 'Evaluating',
    bg: 'rgba(181, 211, 52, 0.16)',
    fg: COLORS.acidLime,
    border: COLORS.acidLime,
  },
  eligible: {
    label: 'Eligible',
    bg: 'rgba(181, 211, 52, 0.08)',
    fg: COLORS.chalk,
    border: 'rgba(181, 211, 52, 0.35)',
  },
  rejected: {
    label: 'Rejected',
    bg: 'rgba(224, 96, 85, 0.10)',
    fg: COLORS.danger,
    border: 'rgba(224, 96, 85, 0.35)',
  },
  selected: {
    label: 'Selected',
    bg: COLORS.acidLime,
    fg: COLORS.obsidianText,
    border: COLORS.acidLime,
  },
};

function formatTag(value: string): string {
  return value.replace(/_/g, ' ');
}

export function CandidatePoolSection({
  candidates,
  candidateStates,
  activeItemId,
}: CandidatePoolSectionProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [expanded, setExpanded] = useState(false);

  const counts = useMemo(() => {
    const c = { waiting: 0, evaluating: 0, eligible: 0, rejected: 0, selected: 0 };
    for (const item of candidates) {
      const st = candidateStates.get(item.id)?.status ?? 'waiting';
      c[st] += 1;
    }
    return c;
  }, [candidates, candidateStates]);

  const orderedAndFiltered = useMemo(() => {
    const rank: Record<CandidateStatus, number> = {
      evaluating: 0,
      selected: 1,
      eligible: 2,
      waiting: 3,
      rejected: 4,
    };
    const filtered = candidates.filter((item) => {
      if (filter === 'all') return true;
      const st = candidateStates.get(item.id)?.status ?? 'waiting';
      if (filter === 'selected') return st === 'selected' || st === 'evaluating';
      return st === filter;
    });

    return [...filtered].sort((a, b) => {
      const sa = candidateStates.get(a.id)?.status ?? 'waiting';
      const sb = candidateStates.get(b.id)?.status ?? 'waiting';
      if (rank[sa] !== rank[sb]) return rank[sa] - rank[sb];
      return b.value - a.value;
    });
  }, [candidates, candidateStates, filter]);

  const visibleLimit = expanded ? orderedAndFiltered.length : 12;
  const visible = orderedAndFiltered.slice(0, visibleLimit);
  const hasMore = orderedAndFiltered.length > visibleLimit;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <Text style={styles.kicker}>SECTION B • CANDIDATE POOL</Text>
          <Text style={styles.title}>
            Candidate Exercises ({candidates.length})
          </Text>
        </View>
      </View>

      <View style={styles.summaryRow}>
        <FilterPill
          label={`All ${candidates.length}`}
          active={filter === 'all'}
          onPress={() => setFilter('all')}
        />
        <FilterPill
          label={`Selected ${counts.selected}`}
          active={filter === 'selected'}
          tone="lime"
          onPress={() => setFilter('selected')}
        />
        <FilterPill
          label={`Eligible ${counts.eligible}`}
          active={filter === 'eligible'}
          onPress={() => setFilter('eligible')}
        />
        <FilterPill
          label={`Rejected ${counts.rejected}`}
          active={filter === 'rejected'}
          tone="danger"
          onPress={() => setFilter('rejected')}
        />
        <FilterPill
          label={`Waiting ${counts.waiting}`}
          active={filter === 'waiting'}
          onPress={() => setFilter('waiting')}
        />
      </View>

      {candidates.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            No exercises matched your current equipment, level, and limitation filters.
          </Text>
        </View>
      ) : (
        <View style={styles.grid}>
          {visible.map((item) => {
            const state = candidateStates.get(item.id) ?? { status: 'waiting' as const };
            const isActive = activeItemId === item.id;
            const effectiveStatus: CandidateStatus =
              isActive && state.status === 'waiting' ? 'evaluating' : state.status;
            const meta = STATUS_META[effectiveStatus];
            const isSelected = effectiveStatus === 'selected';

            return (
              <View
                key={item.id}
                style={[
                  styles.nodeCard,
                  {
                    backgroundColor: meta.bg,
                    borderColor: meta.border,
                    borderWidth: meta.border === 'transparent' ? 0 : 1,
                  },
                ]}
              >
                <View style={styles.nodeTop}>
                  <Text
                    style={[styles.nodeName, isSelected && styles.nodeNameSelected]}
                    numberOfLines={1}
                  >
                    {item.name}
                  </Text>
                  <View
                    style={[
                      styles.scoreBadge,
                      isSelected && styles.scoreBadgeSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.scoreText,
                        isSelected && styles.scoreTextSelected,
                      ]}
                    >
                      {item.value}pt
                    </Text>
                  </View>
                </View>

                <Text
                  style={[styles.nodeMeta, isSelected && styles.nodeMetaSelected]}
                  numberOfLines={1}
                >
                  {formatTag(item.pattern)} • {formatTag(item.muscle_group)} • {item.minutes}m
                </Text>

                <View style={styles.nodeBottom}>
                  <Text style={[styles.statusLabel, { color: meta.fg }]} numberOfLines={1}>
                    {meta.label}
                    {state.reason && effectiveStatus === 'rejected'
                      ? ` • ${state.reason}`
                      : ''}
                  </Text>
                  {item.fatigued_48h && (
                    <Text style={[styles.fatigueTag, isSelected && styles.nodeMetaSelected]}>
                      48h ÷2 ({item.base_value}→{item.value})
                    </Text>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      )}

      {(hasMore || (expanded && orderedAndFiltered.length > 12)) && (
        <Pressable
          onPress={() => setExpanded((v) => !v)}
          style={styles.expandBtn}
        >
          <Text style={styles.expandText}>
            {expanded
              ? 'Show compact view (12)'
              : `Show all ${orderedAndFiltered.length} candidates`}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

function FilterPill({
  label,
  active,
  tone,
  onPress,
}: {
  label: string;
  active: boolean;
  tone?: 'lime' | 'danger';
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.filterPill,
        active && styles.filterPillActive,
        !active && tone === 'danger' && styles.filterPillDanger,
      ]}
    >
      <Text
        style={[
          styles.filterText,
          tone === 'lime' && !active && styles.limeText,
          tone === 'danger' && !active && styles.dangerText,
          active && styles.filterTextActive,
        ]}
      >
        {label}
      </Text>
    </Pressable>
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
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleWrap: { gap: 2 },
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
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  filterPill: {
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  filterPillActive: {
    backgroundColor: COLORS.acidLime,
  },
  filterPillDanger: {
    backgroundColor: 'rgba(224, 96, 85, 0.14)',
  },
  filterText: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.bodySemi,
    fontVariant: ['tabular-nums'],
  },
  filterTextActive: {
    color: COLORS.obsidianText,
    fontFamily: FONTS.bodyBold,
  },
  limeText: { color: COLORS.acidLime },
  dangerText: { color: COLORS.danger },
  emptyBox: {
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.sm,
    padding: SPACING.md,
  },
  emptyText: {
    color: COLORS.concrete,
    fontSize: 13,
    fontFamily: FONTS.body,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  nodeCard: {
    width: '48.8%',
    minWidth: 148,
    flexGrow: 1,
    borderRadius: RADIUS.sm,
    padding: 10,
    gap: 4,
  },
  nodeTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  nodeName: {
    color: COLORS.chalk,
    fontSize: 13,
    fontFamily: FONTS.bodyBold,
    flex: 1,
  },
  nodeNameSelected: {
    color: COLORS.obsidianText,
  },
  scoreBadge: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  scoreBadgeSelected: {
    backgroundColor: COLORS.obsidian,
  },
  scoreText: {
    color: COLORS.acidLime,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    fontVariant: ['tabular-nums'],
  },
  scoreTextSelected: {
    color: COLORS.acidLime,
  },
  nodeMeta: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.body,
    textTransform: 'capitalize',
  },
  nodeMetaSelected: {
    color: COLORS.obsidianText,
    opacity: 0.85,
  },
  nodeBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    marginTop: 2,
  },
  statusLabel: {
    fontSize: 10,
    fontFamily: FONTS.bodyBold,
    flex: 1,
  },
  fatigueTag: {
    color: COLORS.acidLime,
    fontSize: 10,
    fontFamily: FONTS.bodySemi,
    fontVariant: ['tabular-nums'],
  },
  expandBtn: {
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.sm,
    paddingVertical: 9,
    alignItems: 'center',
  },
  expandText: {
    color: COLORS.acidLime,
    fontSize: 12,
    fontFamily: FONTS.bodyBold,
  },
});
