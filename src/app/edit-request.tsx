import { useCallback, useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Redirect,
  router,
  useFocusEffect,
  useLocalSearchParams,
} from 'expo-router';

import { CustomButton } from '@/components/CustomButton';
import { Loading } from '@/components/Loading';
import { REQUEST_CATEGORIES } from '@/constants/categories';
import { useAuth } from '@/context/AuthContext';
import { useNeedMateTheme } from '@/hooks/use-theme';
import { getRequestById, updateRequestDetails } from '@/services/requestService';
import { showAlert } from '@/utils/alert';
import {
  consumePickedLocation,
  formatCoordinates,
} from '@/utils/locationSelection';

export default function EditRequestScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { user, loading: authLoading } = useAuth();
  const { colors } = useNeedMateTheme();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [neededDate, setNeededDate] = useState('');
  const [loadingRequest, setLoadingRequest] = useState(true);
  const [saving, setSaving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      const picked = consumePickedLocation();
      if (picked) {
        setLocation(picked.address);
        setLatitude(picked.latitude);
        setLongitude(picked.longitude);
      }
    }, [])
  );

  useEffect(() => {
    const loadRequest = async () => {
      if (!user) return;

      const requestId = Array.isArray(id) ? id[0] : id;
      if (!requestId) {
        showAlert('Error', 'Request ID is missing.', () => router.back());
        setLoadingRequest(false);
        return;
      }

      try {
        const request = await getRequestById(requestId);
        if (!request) {
          showAlert('Not Found', 'This request no longer exists.', () =>
            router.back()
          );
          return;
        }

        if (request.userId !== user.uid) {
          showAlert('Not Allowed', 'You can only edit your own requests.', () =>
            router.back()
          );
          return;
        }

        if (request.status !== 'OPEN') {
          showAlert('Cannot Edit', 'Only open requests can be edited.', () =>
            router.back()
          );
          return;
        }

        setTitle(request.title);
        setDescription(request.description);
        setCategory(request.category);
        setLocation(request.location);
        setLatitude(
          typeof request.latitude === 'number' ? request.latitude : null
        );
        setLongitude(
          typeof request.longitude === 'number' ? request.longitude : null
        );
        setNeededDate(request.neededDate);
      } catch (error: any) {
        showAlert(
          'Error',
          error?.message || 'Failed to load request details.',
          () => router.back()
        );
      } finally {
        setLoadingRequest(false);
      }
    };

    if (!authLoading && user) {
      void loadRequest();
    }
  }, [authLoading, id, user]);

  if (!authLoading && !user) {
    return <Redirect href="/" />;
  }

  const handleOpenMap = () => {
    router.push({
      pathname: '/location-picker',
      params:
        typeof latitude === 'number' && typeof longitude === 'number'
          ? {
              lat: String(latitude),
              lng: String(longitude),
              address: location,
            }
          : undefined,
    });
  };

  const handleClearPin = () => {
    setLatitude(null);
    setLongitude(null);
  };

  const handleSave = async () => {
    if (
      !title.trim() ||
      !description.trim() ||
      !category ||
      !location.trim() ||
      !neededDate.trim()
    ) {
      showAlert('Missing Details', 'Please fill in all fields.');
      return;
    }

    const requestId = Array.isArray(id) ? id[0] : id;
    if (!user || !requestId) {
      showAlert('Error', 'Unable to update this request.');
      return;
    }

    try {
      setSaving(true);
      await updateRequestDetails(requestId, user.uid, {
        title: title.trim(),
        description: description.trim(),
        category,
        location: location.trim(),
        latitude,
        longitude,
        neededDate: neededDate.trim(),
      });

      showAlert('Updated!', 'Your help request has been updated.', () => {
        router.back();
      });
    } catch (error: any) {
      showAlert('Update Failed', error?.message || 'Unable to update request.');
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || loadingRequest) {
    return <Loading message="Loading request details..." />;
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <LinearGradient
        colors={[colors.headerGradientStart, colors.headerGradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.navyHeader}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, width: 70 }}
        >
          <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit Request</Text>
        <View style={{ width: 70 }} />
      </LinearGradient>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.label, { color: colors.textPrimary }]}>
          Request Title
        </Text>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              color: colors.textPrimary,
            },
          ]}
          placeholder="e.g. Need help buying groceries"
          placeholderTextColor={colors.textSecondary}
          value={title}
          onChangeText={setTitle}
        />

        <Text style={[styles.label, { color: colors.textPrimary }]}>
          Description
        </Text>
        <TextInput
          style={[
            styles.input,
            styles.textArea,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              color: colors.textPrimary,
            },
          ]}
          placeholder="Explain what kind of help you need..."
          placeholderTextColor={colors.textSecondary}
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={4}
        />

        <Text style={[styles.label, { color: colors.textPrimary }]}>
          Category
        </Text>
        <View style={styles.categories}>
          {REQUEST_CATEGORIES.map((item) => {
            const selected = category === item;
            return (
              <TouchableOpacity
                key={item}
                style={[
                  styles.categoryButton,
                  {
                    backgroundColor: selected ? colors.primary : colors.surface,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setCategory(item)}
              >
                <Text
                  style={[
                    styles.categoryText,
                    {
                      color: selected ? '#FFFFFF' : colors.textPrimary,
                      fontWeight: selected ? '700' : '500',
                    },
                  ]}
                >
                  {item}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={[styles.label, { color: colors.textPrimary }]}>
          Location
        </Text>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              color: colors.textPrimary,
            },
          ]}
          placeholder="Enter your location"
          placeholderTextColor={colors.textSecondary}
          value={location}
          onChangeText={setLocation}
        />

        <TouchableOpacity
          style={[styles.mapButton, { backgroundColor: colors.primarySoft }]}
          onPress={handleOpenMap}
          disabled={saving}
        >
          <Text style={[styles.mapButtonText, { color: colors.primary }]}>
            Choose on Map
          </Text>
        </TouchableOpacity>

        {typeof latitude === 'number' && typeof longitude === 'number' && (
          <View style={styles.pinInfoRow}>
            <Text style={[styles.pinInfoText, { color: colors.success }]}>
              Pinned: {formatCoordinates(latitude, longitude)}
            </Text>
            <TouchableOpacity onPress={handleClearPin}>
              <Text style={[styles.clearPinText, { color: colors.danger }]}>
                Clear pin
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <Text style={[styles.label, { color: colors.textPrimary }]}>
          Date Needed
        </Text>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              color: colors.textPrimary,
            },
          ]}
          placeholder="YYYY-MM-DD (e.g. 2026-12-10)"
          placeholderTextColor={colors.textSecondary}
          value={neededDate}
          onChangeText={setNeededDate}
        />

        <CustomButton
          title="Save Changes"
          onPress={() => void handleSave()}
          loading={saving}
          variant="primary"
          style={styles.submitBtn}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  navyHeader: {
    paddingTop: 54,
    paddingBottom: 18,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  backText: {
    color: '#F5820B',
    fontSize: 15,
    fontWeight: '700',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
    marginTop: 14,
  },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    fontSize: 15,
  },
  textArea: {
    height: 105,
    textAlignVertical: 'top',
  },
  categories: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryButton: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
  },
  categoryText: {
    fontSize: 13,
  },
  mapButton: {
    padding: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  mapButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  pinInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingHorizontal: 4,
  },
  pinInfoText: {
    fontSize: 12,
    fontWeight: '600',
  },
  clearPinText: {
    fontSize: 12,
    fontWeight: '700',
  },
  submitBtn: {
    marginTop: 24,
  },
});
