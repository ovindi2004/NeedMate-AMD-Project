import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, router, useFocusEffect } from 'expo-router';

import { CustomButton } from '@/components/CustomButton';
import { REQUEST_CATEGORIES } from '@/constants/categories';
import { useAuth } from '@/context/AuthContext';
import { useNeedMateTheme } from '@/hooks/use-theme';
import { createHelpRequestViaRest } from '@/services/restApiService';
import { showAlert } from '@/utils/alert';
import {
  consumePickedLocation,
  formatCoordinates,
} from '@/utils/locationSelection';

export default function CreateRequestScreen() {
  const { user, loading: authLoading } = useAuth();
  const { colors } = useNeedMateTheme();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState<number | undefined>(undefined);
  const [longitude, setLongitude] = useState<number | undefined>(undefined);
  const [neededDate, setNeededDate] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  if (!authLoading && !user) {
    return <Redirect href="/" />;
  }

  const handlePickPhoto = async (fromCamera: boolean) => {
    try {
      const perm = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!perm.granted) {
        showAlert(
          'Permission Required',
          `Please allow ${fromCamera ? 'camera' : 'photo library'} access to attach a photo.`
        );
        return;
      }

      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            quality: 0.7,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            quality: 0.7,
          });

      if (!result.canceled && result.assets?.[0]?.uri) {
        setPhotoUri(result.assets[0].uri);
      }
    } catch (error: any) {
      showAlert('Photo Error', error?.message || 'Unable to select photo.');
    }
  };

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
    setLatitude(undefined);
    setLongitude(undefined);
  };

  const handleSubmit = async () => {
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

    if (!user) {
      showAlert('Login Required', 'Please login first.');
      return;
    }

    try {
      setError(null);
      setLoading(true);

      await createHelpRequestViaRest({
        userId: user.uid,
        userName: user.displayName || user.email || 'Anonymous',
        title: title.trim(),
        description: description.trim(),
        category,
        location: location.trim(),
        ...(typeof latitude === 'number' && typeof longitude === 'number'
          ? { latitude, longitude }
          : {}),
        neededDate: neededDate.trim(),
        status: 'OPEN',
        createdAt: new Date().toISOString(),
      });

      showAlert('Success!', 'Your help request has been posted.', () => {
        router.replace('/home');
      });
    } catch (err: any) {
      const message = err?.message || 'Failed to create request.';
      setError(message);
      showAlert('Error', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View
        style={[
          styles.headerBar,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
          Create Request
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Photo Upload / Camera Section */}
        <View
          style={[
            styles.photoBox,
            { backgroundColor: colors.surface, borderColor: colors.primary },
          ]}
        >
          {photoUri ? (
            <View style={styles.photoPreviewRow}>
              <Image source={{ uri: photoUri }} style={styles.photoThumb} />
              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.photoTitle, { color: colors.textPrimary }]}
                >
                  Photo attached
                </Text>
                <Text
                  style={[styles.photoSub, { color: colors.textSecondary }]}
                >
                  You can also share photos directly in chat after acceptance.
                </Text>
              </View>
              <TouchableOpacity onPress={() => setPhotoUri(null)}>
                <Text style={[styles.removePhoto, { color: colors.danger }]}>
                  Remove
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.photoUploadInner}>
              <View
                style={[
                  styles.cameraCircle,
                  { backgroundColor: colors.primarySoft },
                ]}
              >
                <Ionicons name="camera" size={28} color={colors.secondary} />
              </View>
              <Text style={[styles.uploadTitle, { color: colors.textPrimary }]}>
                Upload Photo
              </Text>
              <Text style={[styles.uploadSub, { color: colors.textSecondary }]}>
                or Take a Photo (Optional)
              </Text>
              <View style={styles.photoActions}>
                <TouchableOpacity
                  style={[
                    styles.photoBtn,
                    { backgroundColor: colors.primarySoft },
                  ]}
                  onPress={() => void handlePickPhoto(false)}
                >
                  <Ionicons
                    name="images-outline"
                    size={16}
                    color={colors.primary}
                  />
                  <Text
                    style={[styles.photoBtnText, { color: colors.primary }]}
                  >
                    Gallery
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.photoBtn,
                    { backgroundColor: colors.secondarySoft },
                  ]}
                  onPress={() => void handlePickPhoto(true)}
                >
                  <Ionicons
                    name="camera-outline"
                    size={16}
                    color={colors.textPrimary}
                  />
                  <Text
                    style={[styles.photoBtnText, { color: colors.textPrimary }]}
                  >
                    Camera
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        <Text style={[styles.label, { color: colors.textPrimary }]}>
          Title *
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
          Description *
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
          placeholder="Explain the details clearly..."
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
                    backgroundColor: selected
                      ? colors.primary
                      : colors.surface,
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
          placeholder="Enter location or choose on map"
          placeholderTextColor={colors.textSecondary}
          value={location}
          onChangeText={setLocation}
        />

        <TouchableOpacity
          style={[
            styles.mapButton,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
          onPress={handleOpenMap}
          disabled={loading}
        >
          <View style={styles.mapButtonLeft}>
            <View
              style={[
                styles.mapPinBadge,
                { backgroundColor: colors.primarySoft },
              ]}
            >
              <Ionicons name="location" size={18} color={colors.primary} />
            </View>
            <Text style={[styles.mapButtonText, { color: colors.textPrimary }]}>
              Choose on Map
            </Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={colors.textSecondary}
          />
        </TouchableOpacity>

        {typeof latitude === 'number' && typeof longitude === 'number' && (
          <View style={styles.pinInfoRow}>
            <View style={styles.pinInfoLeft}>
              <Ionicons name="pin" size={14} color={colors.success} />
              <Text style={[styles.pinInfoText, { color: colors.success }]}>
                Pinned: {formatCoordinates(latitude, longitude)}
              </Text>
            </View>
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

        {error && (
          <View
            style={[
              styles.errorBanner,
              {
                backgroundColor: colors.dangerSoft,
                borderColor: colors.danger,
              },
            ]}
          >
            <Text style={[styles.errorBannerText, { color: colors.danger }]}>
              {error}
            </Text>
          </View>
        )}

        <CustomButton
          title="Post Request"
          onPress={() => void handleSubmit()}
          loading={loading}
          variant="primary"
          style={styles.submitBtn}
        />

        {loading && (
          <View style={styles.submittingRow}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
              Saving your request...
            </Text>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  headerBar: {
    paddingTop: 52,
    paddingBottom: 14,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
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
  typeRow: {
    flexDirection: 'row',
    gap: 12,
  },
  typeCard: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    gap: 4,
  },
  typeEmoji: {
    fontSize: 22,
  },
  typeLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  photoBox: {
    borderRadius: 18,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    padding: 16,
    marginTop: 6,
  },
  photoUploadInner: {
    alignItems: 'center',
  },
  cameraCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  uploadTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  uploadSub: {
    fontSize: 12,
    marginTop: 2,
    marginBottom: 12,
  },
  photoActions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  photoBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  photoPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  photoThumb: {
    width: 54,
    height: 54,
    borderRadius: 12,
  },
  photoTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  photoSub: {
    fontSize: 12,
    marginTop: 2,
  },
  removePhoto: {
    fontSize: 12,
    fontWeight: '700',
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
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  mapButtonLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mapPinBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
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
  pinInfoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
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
    borderRadius: 28,
  },
  submittingRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  errorBanner: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginTop: 16,
  },
  errorBannerText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
