import React from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { COLORS, FONTS, SPACING } from '../constants/theme';

export default function BootScreen() {
  return (
    <View style={styles.container}>
      <Image
        source={require('../../assets/images/logo_dark_mode.png')}
        style={styles.logo}
        resizeMode="contain"
      />
      <Text style={styles.title}>UPLIFT</Text>
      <ActivityIndicator color={COLORS.acidLime} size="large" style={styles.spinner} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  logo: { width: 88, height: 88 },
  title: {
    color: COLORS.chalk,
    fontSize: 30,
    fontFamily: FONTS.heading,
    letterSpacing: 3,
  },
  spinner: { marginTop: SPACING.md },
});
