import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type TextInputProps,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import { useNeedMateTheme } from '@/hooks/use-theme';

interface CustomInputProps extends TextInputProps {
  label?: string;
  isPassword?: boolean;
  leftIcon?: React.ComponentProps<typeof Ionicons>['name'];
}

export function CustomInput({
  label,
  isPassword = false,
  leftIcon,
  style,
  ...props
}: CustomInputProps) {
  const { colors } = useNeedMateTheme();
  const [hidden, setHidden] = useState(isPassword);

  return (
    <View style={styles.wrapper}>
      {Boolean(label) && (
        <Text style={[styles.label, { color: colors.textPrimary }]}>{label}</Text>
      )}
      <View
        style={[
          styles.inputRow,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        {leftIcon && (
          <Ionicons
            name={leftIcon}
            size={19}
            color={colors.textSecondary}
            style={styles.leftIcon}
          />
        )}
        <TextInput
          {...props}
          secureTextEntry={isPassword ? hidden : props.secureTextEntry}
          placeholderTextColor={colors.textSecondary}
          style={[styles.input, { color: colors.textPrimary }, style]}
        />
        {isPassword && (
          <TouchableOpacity
            onPress={() => setHidden((prev) => !prev)}
            style={styles.eyeButton}
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
          >
            <Ionicons
              name={hidden ? 'eye-outline' : 'eye-off-outline'}
              size={20}
              color={colors.textSecondary}
            />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
  },
  leftIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 15,
  },
  eyeButton: {
    paddingLeft: 10,
    paddingVertical: 8,
  },
});
