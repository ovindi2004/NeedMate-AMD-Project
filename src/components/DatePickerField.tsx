import React, { useMemo, useState } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';

import { useNeedMateTheme } from '@/hooks/use-theme';

interface DatePickerFieldProps {
  label?: string;
  value: string;
  onChange: (formattedDate: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

export const getTodayStart = (): Date => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
};

export const formatDateDDMMYYYY = (date: Date): string => {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
};

const formatDateYYYYMMDD = (date: Date): string => {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${yyyy}-${mm}-${dd}`;
};

export const parseStoredDate = (raw?: string | null): Date | null => {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;

  // DD/MM/YYYY
  const ddmmyyyy = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (ddmmyyyy) {
    const day = Number(ddmmyyyy[1]);
    const month = Number(ddmmyyyy[2]) - 1;
    const year = Number(ddmmyyyy[3]);
    const parsed = new Date(year, month, day);
    if (
      parsed.getFullYear() === year &&
      parsed.getMonth() === month &&
      parsed.getDate() === day
    ) {
      return parsed;
    }
  }

  // YYYY-MM-DD
  const yyyymmdd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (yyyymmdd) {
    const year = Number(yyyymmdd[1]);
    const month = Number(yyyymmdd[2]) - 1;
    const day = Number(yyyymmdd[3]);
    const parsed = new Date(year, month, day);
    if (
      parsed.getFullYear() === year &&
      parsed.getMonth() === month &&
      parsed.getDate() === day
    ) {
      return parsed;
    }
  }

  const fallback = new Date(trimmed);
  if (!Number.isNaN(fallback.getTime())) {
    return new Date(
      fallback.getFullYear(),
      fallback.getMonth(),
      fallback.getDate()
    );
  }

  return null;
};

export const normalizeToDDMMYYYY = (raw?: string | null): string => {
  const parsed = parseStoredDate(raw);
  return parsed ? formatDateDDMMYYYY(parsed) : (raw || '').trim();
};

export function DatePickerField({
  label = 'Date Needed',
  value,
  onChange,
  disabled = false,
  placeholder = 'Select date (DD/MM/YYYY)',
}: DatePickerFieldProps) {
  const { colors, isDark } = useNeedMateTheme();
  const [showPicker, setShowPicker] = useState(false);

  const todayStart = useMemo(() => getTodayStart(), []);

  const pickerValue = useMemo(() => {
    const parsed = parseStoredDate(value);
    if (!parsed) return todayStart;
    return parsed < todayStart ? todayStart : parsed;
  }, [todayStart, value]);

  const displayText = useMemo(() => {
    if (!value.trim()) return '';
    return normalizeToDDMMYYYY(value);
  }, [value]);

  const handleNativeChange = (
    event: DateTimePickerEvent,
    selectedDate?: Date
  ) => {
    if (Platform.OS === 'android') {
      setShowPicker(false);
    }
    if (event.type === 'dismissed' || !selectedDate) {
      return;
    }

    const pickedDay = new Date(
      selectedDate.getFullYear(),
      selectedDate.getMonth(),
      selectedDate.getDate()
    );
    const safeDay = pickedDay < todayStart ? todayStart : pickedDay;
    onChange(formatDateDDMMYYYY(safeDay));
  };

  if (Platform.OS === 'web') {
    const webInputValue = (() => {
      const parsed = parseStoredDate(value);
      return parsed ? formatDateYYYYMMDD(parsed) : '';
    })();

    return (
      <View style={styles.wrapper}>
        {Boolean(label) && (
          <Text style={[styles.label, { color: colors.textPrimary }]}>
            {label}
          </Text>
        )}
        <View
          style={[
            styles.fieldButton,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.fieldLeft}>
            <View
              style={[
                styles.iconBadge,
                { backgroundColor: colors.primarySoft },
              ]}
            >
              <Ionicons
                name="calendar-outline"
                size={18}
                color={colors.primary}
              />
            </View>
            <input
              type="date"
              value={webInputValue}
              min={formatDateYYYYMMDD(todayStart)}
              disabled={disabled}
              onChange={(e) => {
                const parsed = parseStoredDate(e.target.value);
                if (parsed) {
                  const safeDay = parsed < todayStart ? todayStart : parsed;
                  onChange(formatDateDDMMYYYY(safeDay));
                }
              }}
              style={{
                flex: 1,
                border: 'none',
                outline: 'none',
                backgroundColor: 'transparent',
                color: colors.textPrimary,
                fontSize: 15,
                fontFamily: 'inherit',
                cursor: disabled ? 'not-allowed' : 'pointer',
              }}
            />
          </View>
          {Boolean(displayText) && (
            <Text style={[styles.webFormattedHint, { color: colors.primary }]}>
              {displayText}
            </Text>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      {Boolean(label) && (
        <Text style={[styles.label, { color: colors.textPrimary }]}>
          {label}
        </Text>
      )}

      <TouchableOpacity
        style={[
          styles.fieldButton,
          {
            backgroundColor: colors.surface,
            borderColor: showPicker ? colors.primary : colors.border,
          },
          disabled && styles.disabled,
        ]}
        onPress={() => setShowPicker((prev) => !prev)}
        disabled={disabled}
        activeOpacity={0.82}
        accessibilityLabel="Select needed date"
      >
        <View style={styles.fieldLeft}>
          <View
            style={[styles.iconBadge, { backgroundColor: colors.primarySoft }]}
          >
            <Ionicons
              name="calendar-outline"
              size={18}
              color={colors.primary}
            />
          </View>
          <Text
            style={[
              styles.fieldText,
              {
                color: displayText ? colors.textPrimary : colors.textSecondary,
                fontWeight: displayText ? '600' : '400',
              },
            ]}
          >
            {displayText || placeholder}
          </Text>
        </View>
        <Ionicons
          name="chevron-forward"
          size={18}
          color={colors.textSecondary}
        />
      </TouchableOpacity>

      {showPicker && (
        <View
          style={[
            styles.pickerWrap,
            Platform.OS === 'ios' && {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
            },
          ]}
        >
          <DateTimePicker
            value={pickerValue}
            mode="date"
            display={Platform.OS === 'ios' ? 'inline' : 'default'}
            minimumDate={todayStart}
            themeVariant={isDark ? 'dark' : 'light'}
            accentColor={colors.primary}
            onChange={handleNativeChange}
          />
          {Platform.OS === 'ios' && (
            <TouchableOpacity
              style={[styles.iosDoneBtn, { backgroundColor: colors.primary }]}
              onPress={() => {
                if (!value.trim()) {
                  onChange(formatDateDDMMYYYY(pickerValue));
                }
                setShowPicker(false);
              }}
            >
              <Text style={styles.iosDoneText}>Done</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginTop: 14,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
  },
  fieldButton: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldText: {
    fontSize: 15,
  },
  webFormattedHint: {
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 8,
  },
  disabled: {
    opacity: 0.6,
  },
  pickerWrap: {
    marginTop: 10,
    borderRadius: 16,
    overflow: 'hidden',
  },
  iosDoneBtn: {
    marginHorizontal: 14,
    marginBottom: 14,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  iosDoneText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
