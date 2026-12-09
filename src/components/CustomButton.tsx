import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { useNeedMateTheme } from '@/hooks/use-theme';

interface CustomButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'accent' | 'secondary' | 'outline' | 'danger' | 'success';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}

export function CustomButton({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  style,
}: CustomButtonProps) {
  const { colors } = useNeedMateTheme();

  if (variant === 'primary' || variant === 'accent') {
    const gradientColors: [string, string] =
      variant === 'accent'
        ? [colors.accentLight, colors.accent]
        : [colors.primaryLight, colors.primaryDark];

    return (
      <TouchableOpacity
        onPress={onPress}
        disabled={disabled || loading}
        activeOpacity={0.88}
        style={[
          styles.gradientShadow,
          { shadowColor: variant === 'accent' ? colors.accent : colors.primary },
          (disabled || loading) && styles.disabled,
          style,
        ]}
      >
        <LinearGradient
          colors={gradientColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.button}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={[styles.text, { color: '#FFFFFF' }]}>{title}</Text>
          )}
        </LinearGradient>
      </TouchableOpacity>
    );
  }

  const backgroundColor =
    variant === 'secondary'
      ? colors.secondary
      : variant === 'success'
      ? colors.success
      : variant === 'danger'
      ? colors.dangerSoft
      : 'transparent';

  const textColor =
    variant === 'outline'
      ? colors.primary
      : variant === 'danger'
      ? colors.danger
      : '#FFFFFF';

  const borderStyle =
    variant === 'outline'
      ? { borderWidth: 1.5, borderColor: colors.primary }
      : undefined;

  return (
    <TouchableOpacity
      style={[
        styles.button,
        { backgroundColor },
        borderStyle,
        (disabled || loading) && styles.disabled,
        style,
      ]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.85}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <Text style={[styles.text, { color: textColor }]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  gradientShadow: {
    borderRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.24,
    shadowRadius: 12,
    elevation: 4,
  },
  button: {
    paddingVertical: 15,
    paddingHorizontal: 18,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontSize: 16,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.6,
  },
});
