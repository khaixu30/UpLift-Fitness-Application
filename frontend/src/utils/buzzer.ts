import { useCallback, useEffect } from 'react';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';

const warnSound = require('../../assets/sounds/buzzer_warn.wav');
const endSound = require('../../assets/sounds/buzzer_end.wav');

export function useRestBuzzer() {
  const warnPlayer = useAudioPlayer(warnSound);
  const endPlayer = useAudioPlayer(endSound);

  useEffect(() => {
    void setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: 'mixWithOthers',
    }).catch(() => undefined);
  }, []);

  const playWarning = useCallback(async () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
    try {
      await warnPlayer.seekTo(0);
      warnPlayer.play();
    } catch {
      // Audio playback may be unavailable on muted web tabs
    }
  }, [warnPlayer]);

  const playComplete = useCallback(async () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    try {
      await endPlayer.seekTo(0);
      endPlayer.play();
    } catch {
      // Audio playback may be unavailable on muted web tabs
    }
  }, [endPlayer]);

  return { playWarning, playComplete };
}
