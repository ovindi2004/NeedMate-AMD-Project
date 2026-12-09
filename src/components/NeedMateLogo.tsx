import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { useNeedMateTheme } from '@/hooks/use-theme';

interface NeedMateLogoProps {
  size?: 'sm' | 'md' | 'lg';
  lightWordmark?: boolean;
}

export function NeedMateLogo({
  size = 'md',
  lightWordmark = false,
}: NeedMateLogoProps) {
  const { colors, isDark } = useNeedMateTheme();

  const iconBoxSize = size === 'lg' ? 92 : size === 'sm' ? 56 : 76;
  const iconSize = size === 'lg' ? 40 : size === 'sm' ? 23 : 33;
  const titleSize = size === 'lg' ? 36 : size === 'sm' ? 24 : 30;
  const needColor = lightWordmark
    ? '#FFFFFF'
    : isDark
    ? colors.textPrimary
    : colors.secondary;

  return (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.emblem,
          {
            width: iconBoxSize,
            height: iconBoxSize,
            borderRadius: iconBoxSize / 2,
            backgroundColor: isDark ? colors.surface : '#FFFFFF',
            borderColor: lightWordmark ? 'rgba(255,255,255,0.35)' : colors.primarySoft,
          },
        ]}
      >
        <LinearGradient
          colors={[colors.accentLight, colors.accent, colors.primary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.innerBadge,
            {
              width: iconBoxSize - 10,
              height: iconBoxSize - 10,
              borderRadius: (iconBoxSize - 10) / 2,
            },
          ]}
        >
          <FontAwesome5 name="hands-helping" size={iconSize} color="#FFFFFF" />
        </LinearGradient>
      </View>

      <Text style={[styles.wordmark, { fontSize: titleSize }]}>
        <Text style={{ color: needColor }}>Need</Text>
        <Text style={{ color: colors.accent }}>Mate</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emblem: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    shadowColor: '#3B1D7A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 14,
    elevation: 6,
    marginBottom: 10,
  },
  innerBadge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmark: {
    fontWeight: '800',
    letterSpacing: -0.5,
  },
});
