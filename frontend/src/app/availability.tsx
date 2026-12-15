import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, FONTS, RADIUS, SPACING } from '../constants/theme';
import { IconButton } from '../components/ui/IconButton';
import {
  addAvailability,
  deleteAvailability,
  getAvailability,
  getBestAvailability,
} from '../api/availability';
import type { AvailabilitySlot } from '../types/Schema';

const DAYS = [
  { label: 'M', value: 1 },
  { label: 'T', value: 2 },
  { label: 'W', value: 3 },
  { label: 'T', value: 4 },
  { label: 'F', value: 5 },
  { label: 'S', value: 6 },
  { label: 'S', value: 7 },
];

const DAY_NAMES = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DURATIONS = [30, 45, 60, 90, 120];

function formatMins(total: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 45, total));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export default function AvailabilityScreen() {
  const router = useRouter();
  const [day, setDay] = useState<number>(1);
  const [startMinutes, setStartMinutes] = useState<number>(7 * 60); // 07:00
  const [duration, setDuration] = useState<number>(60);

  const [rawSlots, setRawSlots] = useState<AvailabilitySlot[]>([]);
  const [bestSlots, setBestSlots] = useState<AvailabilitySlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [raw, best] = await Promise.all([getAvailability(), getBestAvailability()]);
      setRawSlots(raw);
      setBestSlots(best);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const endMins = Math.min(23 * 60 + 59, startMinutes + duration);
      await addAvailability({
        day_of_week: day,
        start_time: formatMins(startMinutes),
        end_time: formatMins(endMins),
      });
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleLoadOverlapsDemo = async () => {
    if (saving) return;
    setSaving(true);
    try {
      // Seed overlapping intervals for the selected weekday to demonstrate maxSlots
      await Promise.all([
        addAvailability({ day_of_week: day, start_time: '06:00', end_time: '08:00' }),
        addAvailability({ day_of_week: day, start_time: '07:00', end_time: '07:45' }),
        addAvailability({ day_of_week: day, start_time: '07:50', end_time: '09:00' }),
      ]);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    await deleteAvailability(id);
    await load();
  };

  const bestIds = new Set(bestSlots.map((s) => s.id));
  const endPreview = formatMins(Math.min(23 * 60 + 59, startMinutes + duration));

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.navRow}>
          <IconButton
            icon="arrow-back"
            variant="secondary"
            size="sm"
            accessibilityLabel="Back"
            onPress={() => router.back()}
          />
          <Text style={styles.kicker}>INTERVAL SCHEDULING</Text>
          <IconButton
            icon="sparkles"
            variant="outline"
            size="sm"
            loading={saving}
            accessibilityLabel="Add overlapping demo intervals"
            onPress={() => void handleLoadOverlapsDemo()}
          />
        </View>

        <Text style={styles.heading}>Availability</Text>
        <Text style={styles.sub}>
          Tap weekday, start time & duration. Earliest-finish-time greedy algorithm selects max non-overlapping windows.
        </Text>

        <View style={styles.card}>
          <Text style={styles.label}>WEEKDAY</Text>
          <View style={styles.dayRow}>
            {DAYS.map((d) => {
              const active = day === d.value;
              return (
                <Pressable
                  key={d.value}
                  onPress={() => setDay(d.value)}
                  style={[styles.dayTile, active && styles.dayTileActive]}
                >
                  <Text style={[styles.dayText, active && styles.dayTextActive]}>{d.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>START TIME</Text>
          <View style={styles.stepper}>
            <IconButton
              icon="remove"
              variant="ghost"
              size="md"
              accessibilityLabel="Earlier start time"
              onPress={() => setStartMinutes((m) => Math.max(5 * 60, m - 30))}
            />
            <View style={styles.timeReadout}>
              <Text style={styles.timeMain}>{formatMins(startMinutes)}</Text>
              <Text style={styles.timeRange}>→ {endPreview}</Text>
            </View>
            <IconButton
              icon="add"
              variant="ghost"
              size="md"
              accessibilityLabel="Later start time"
              onPress={() => setStartMinutes((m) => Math.min(22 * 60, m + 30))}
            />
          </View>

          <Text style={styles.label}>DURATION</Text>
          <View style={styles.dayRow}>
            {DURATIONS.map((d) => {
              const active = duration === d;
              return (
                <Pressable
                  key={d}
                  onPress={() => setDuration(d)}
                  style={[styles.durChip, active && styles.dayTileActive]}
                >
                  <Text style={[styles.dayText, active && styles.dayTextActive]}>{d}m</Text>
                </Pressable>
              );
            })}
          </View>

          <IconButton
            icon="add"
            variant="primary"
            size="wide"
            iconSize={26}
            loading={saving}
            accessibilityLabel="Add availability slot"
            onPress={() => void handleAdd()}
          />
        </View>

        {loading ? (
          <ActivityIndicator color={COLORS.acidLime} />
        ) : (
          <View style={styles.section}>
            <View style={styles.summaryHeader}>
              <Text style={styles.label}>
                OPTIMAL ({bestSlots.length}) OF {rawSlots.length} SLOTS
              </Text>
              <Text style={styles.algoTag}>maxSlots O(n log n)</Text>
            </View>

            {rawSlots.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.emptyText}>
                  No slots yet. Tap + above or ✨ to test overlapping intervals.
                </Text>
              </View>
            ) : (
              rawSlots.map((slot) => {
                const chosen = bestIds.has(slot.id);
                return (
                  <View
                    key={slot.id}
                    style={[styles.slotCard, chosen && styles.slotCardChosen]}
                  >
                    <Ionicons
                      name={chosen ? 'checkmark-circle' : 'close-circle-outline'}
                      size={20}
                      color={chosen ? COLORS.acidLime : COLORS.concrete}
                    />
                    <View style={styles.slotInfo}>
                      <Text style={styles.slotTitle}>
                        {DAY_NAMES[slot.day_of_week]} • {slot.start_time} – {slot.end_time}
                      </Text>
                      <Text style={styles.slotStatus}>
                        {chosen ? 'Selected by Interval Scheduling' : 'Skipped (overlaps)'}
                      </Text>
                    </View>
                    <IconButton
                      icon="trash-outline"
                      variant="danger"
                      size="sm"
                      accessibilityLabel="Remove slot"
                      onPress={() => void handleDelete(slot.id)}
                    />
                  </View>
                );
              })
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.obsidian },
  content: { padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kicker: {
    color: COLORS.acidLime,
    fontSize: 10,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.3,
  },
  heading: { color: COLORS.chalk, fontSize: 28, fontFamily: FONTS.heading },
  sub: { color: COLORS.concrete, fontSize: 13, fontFamily: FONTS.body, lineHeight: 19 },
  card: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  label: {
    color: COLORS.concrete,
    fontSize: 11,
    fontFamily: FONTS.bodyBold,
    letterSpacing: 1.2,
  },
  dayRow: { flexDirection: 'row', gap: SPACING.xs },
  dayTile: {
    flex: 1,
    minHeight: 42,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
  },
  durChip: {
    flex: 1,
    minHeight: 42,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayTileActive: { backgroundColor: COLORS.acidLime },
  dayText: { color: COLORS.chalk, fontSize: 13, fontFamily: FONTS.bodyBold },
  dayTextActive: { color: COLORS.obsidianText },
  stepper: {
    backgroundColor: COLORS.obsidian,
    borderRadius: RADIUS.md,
    padding: SPACING.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timeReadout: { alignItems: 'center' },
  timeMain: {
    color: COLORS.acidLime,
    fontSize: 26,
    fontFamily: FONTS.heading,
    fontVariant: ['tabular-nums'],
  },
  timeRange: { color: COLORS.concrete, fontSize: 12, fontFamily: FONTS.bodySemi },
  section: { gap: SPACING.sm },
  summaryHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  algoTag: { color: COLORS.acidLime, fontSize: 11, fontFamily: FONTS.bodyBold },
  emptyText: { color: COLORS.concrete, fontSize: 13, fontFamily: FONTS.body },
  slotCard: {
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    opacity: 0.72,
  },
  slotCardChosen: {
    opacity: 1,
    borderWidth: 1,
    borderColor: COLORS.acidLime,
  },
  slotInfo: { flex: 1, gap: 2 },
  slotTitle: { color: COLORS.chalk, fontSize: 15, fontFamily: FONTS.bodyBold },
  slotStatus: { color: COLORS.concrete, fontSize: 11, fontFamily: FONTS.body },
});
