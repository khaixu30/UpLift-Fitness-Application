import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, FONTS, RADIUS, SPACING } from '../../constants/theme';
import { IconButton } from '../../components/ui/IconButton';
import { useAuth } from '../../context/AuthContext';

export default function LoginScreen() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        await signIn(email.trim(), password);
      } else {
        await signUp(name.trim() || 'Athlete', email.trim(), password);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickDemo = async () => {
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const demoEmail = 'demo@uplift.app';
      const demoPass = 'uplift1234';
      try {
        await signIn(demoEmail, demoPass);
      } catch {
        await signUp('Demo Athlete', demoEmail, demoPass);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Demo login failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.brandBlock}>
            <Image
              source={require('../../../assets/images/logo_dark_mode.png')}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={styles.brandTitle}>UPLIFT</Text>
            <Text style={styles.tagline}>Algorithmic training. Zero friction.</Text>
          </View>

          <View style={styles.modeSwitch}>
            <Pressable
              onPress={() => {
                setMode('login');
                setError(null);
              }}
              style={[styles.modePill, mode === 'login' && styles.modePillActive]}
            >
              <Ionicons
                name="log-in-outline"
                size={18}
                color={mode === 'login' ? COLORS.obsidianText : COLORS.chalk}
              />
              <Text style={[styles.modeText, mode === 'login' && styles.modeTextActive]}>
                Sign In
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setMode('register');
                setError(null);
              }}
              style={[styles.modePill, mode === 'register' && styles.modePillActive]}
            >
              <Ionicons
                name="person-add-outline"
                size={18}
                color={mode === 'register' ? COLORS.obsidianText : COLORS.chalk}
              />
              <Text style={[styles.modeText, mode === 'register' && styles.modeTextActive]}>
                Join
              </Text>
            </Pressable>
          </View>

          <View style={styles.form}>
            {mode === 'register' && (
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Name"
                placeholderTextColor={COLORS.concrete}
                style={styles.input}
                autoCapitalize="words"
              />
            )}
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Email"
              placeholderTextColor={COLORS.concrete}
              style={styles.input}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Password (min 8 chars)"
              placeholderTextColor={COLORS.concrete}
              style={styles.input}
              secureTextEntry
            />

            {error && (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color={COLORS.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <View style={styles.actionsRow}>
              <IconButton
                icon="flash"
                variant="secondary"
                size="lg"
                disabled={busy}
                accessibilityLabel="Instant demo login"
                onPress={handleQuickDemo}
              />
              <IconButton
                icon="arrow-forward"
                variant="primary"
                size="wide"
                iconSize={26}
                loading={busy}
                accessibilityLabel={mode === 'login' ? 'Sign in' : 'Create account'}
                onPress={handleSubmit}
              />
            </View>
            <Text style={styles.demoHint}>
              Tap ⚡ for 1-tap demo account access
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.obsidian },
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    padding: SPACING.lg,
    justifyContent: 'center',
    gap: SPACING.lg,
  },
  brandBlock: { alignItems: 'center', gap: SPACING.xs },
  logo: { width: 78, height: 78 },
  brandTitle: {
    color: COLORS.chalk,
    fontSize: 34,
    fontFamily: FONTS.heading,
    letterSpacing: 3,
  },
  tagline: {
    color: COLORS.concrete,
    fontSize: 13,
    fontFamily: FONTS.body,
  },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    padding: 4,
    gap: 4,
  },
  modePill: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADIUS.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  modePillActive: { backgroundColor: COLORS.acidLime },
  modeText: {
    color: COLORS.chalk,
    fontSize: 14,
    fontFamily: FONTS.bodySemi,
  },
  modeTextActive: {
    color: COLORS.obsidianText,
    fontFamily: FONTS.bodyBold,
  },
  form: { gap: SPACING.sm },
  input: {
    minHeight: 54,
    backgroundColor: COLORS.deepMoss,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    color: COLORS.chalk,
    fontSize: 15,
    fontFamily: FONTS.body,
    borderWidth: 1,
    borderColor: 'rgba(236, 237, 232, 0.1)',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 6,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 13,
    fontFamily: FONTS.bodyMedium,
    flex: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.xs,
    alignItems: 'center',
  },
  demoHint: {
    color: COLORS.concrete,
    fontSize: 12,
    fontFamily: FONTS.body,
    textAlign: 'center',
    marginTop: SPACING.xs,
  },
});
