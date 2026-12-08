import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';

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

  const iconBoxSize = size === 'lg' ? 88 : size === 'sm' ? 56 : 74;
  const iconSize = size === 'lg' ? 40 : size === 'sm' ? 24 : 34;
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
            borderColor: colors.primarySoft,
          },
        ]}
      >
        <View
          style={[
            styles.innerBadge,
            {
              width: iconBoxSize - 12,
              height: iconBoxSize - 12,
              borderRadius: (iconBoxSize - 12) / 2,
              backgroundColor: colors.secondary,
            },
          ]}
        >
          <FontAwesome5 name="hands-helping" size={iconSize} color={colors.primary} />
        </View>
      </View>

      <Text style={[styles.wordmark, { fontSize: titleSize }]}>
        <Text style={{ color: needColor }}>Need</Text>
        <Text style={{ color: colors.primary }}>Mate</Text>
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
    shadowColor: '#092B4C',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 4,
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
