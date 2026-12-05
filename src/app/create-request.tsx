
import { useCallback, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { REQUEST_CATEGORIES } from '@/constants/categories';
import { useAuth } from '@/context/AuthContext';
import { createRequest } from '@/services/requestService';
import { showAlert } from '@/utils/alert';
import {
  consumePickedLocation,
  formatCoordinates,
} from '@/utils/locationSelection';

export default function CreateRequestScreen() {
  const { user, loading: authLoading } = useAuth();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState<number | undefined>(undefined);
  const [longitude, setLongitude] = useState<number | undefined>(undefined);
  const [neededDate, setNeededDate] = useState('');
  const [loading, setLoading] = useState(false);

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
    if (!title.trim() || !description.trim() ||
        !category || !location.trim() || !neededDate.trim()) {
      showAlert('Missing Details', 'Please fill in all fields.');
      return;
    }

    if (!user) {
      showAlert('Login Required', 'Please login first.');
      return;
    }

    try {
      setLoading(true);

      await createRequest({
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

      showAlert('Success!', 'Your help request has been created.', () => {
        router.replace('/home');
      });
    } catch (error: any) {
      showAlert('Error', error?.message || 'Failed to create request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.logo}>NeedMate</Text>
        <Text style={styles.heading}>Create Help Request</Text>
        <Text style={styles.subtitle}>
          Tell the community what help you need.
        </Text>

        <Text style={styles.label}>Request Title</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Need help buying groceries"
          value={title}
          onChangeText={setTitle}
        />

        <Text style={styles.label}>Description</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Explain what kind of help you need..."
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={4}
        />

        <Text style={styles.label}>Category</Text>
        <View style={styles.categories}>
          {REQUEST_CATEGORIES.map((item) => (
            <TouchableOpacity
              key={item}
              style={[
                styles.categoryButton,
                category === item && styles.selectedCategory,
              ]}
              onPress={() => setCategory(item)}
            >
              <Text
                style={[
                  styles.categoryText,
                  category === item && styles.selectedCategoryText,
                ]}
              >
                {item}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Location</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter your location"
          value={location}
          onChangeText={setLocation}
        />

        <TouchableOpacity
          style={styles.mapButton}
          onPress={handleOpenMap}
          disabled={loading}
        >
          <Text style={styles.mapButtonText}>📍 Choose on Map</Text>
        </TouchableOpacity>

        {typeof latitude === 'number' && typeof longitude === 'number' && (
          <View style={styles.pinInfoRow}>
            <Text style={styles.pinInfoText}>
              📌 Pinned: {formatCoordinates(latitude, longitude)}
            </Text>
            <TouchableOpacity onPress={handleClearPin}>
              <Text style={styles.clearPinText}>Clear pin</Text>
            </TouchableOpacity>
          </View>
        )}

        <Text style={styles.label}>Date Help Needed</Text>
        <TextInput
          style={styles.input}
          placeholder="YYYY-MM-DD (e.g. 2026-12-10)"
          value={neededDate}
          onChangeText={setNeededDate}
        />

        <TouchableOpacity
          style={styles.submitButton}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitText}>Submit Request</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Text style={styles.backText}>Go Back</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FF',
  },
  content: {
    padding: 25,
    paddingTop: 50,
    paddingBottom: 40,
  },
  logo: {
    fontSize: 25,
    fontWeight: 'bold',
    color: '#5146E5',
    marginBottom: 20,
  },
  heading: {
    fontSize: 27,
    fontWeight: 'bold',
    color: '#20244A',
  },
  subtitle: {
    fontSize: 14,
    color: '#777',
    marginTop: 8,
    marginBottom: 25,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    color: '#20244A',
    marginBottom: 8,
    marginTop: 15,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E1E3EF',
    borderRadius: 12,
    padding: 15,
    fontSize: 15,
  },
  textArea: {
    height: 110,
    textAlignVertical: 'top',
  },
  categories: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  categoryButton: {
    paddingVertical: 11,
    paddingHorizontal: 15,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E1E3EF',
  },
  selectedCategory: {
    backgroundColor: '#5146E5',
    borderColor: '#5146E5',
  },
  categoryText: {
    color: '#555',
    fontSize: 13,
  },
  selectedCategoryText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  submitButton: {
    backgroundColor: '#5146E5',
    padding: 17,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 30,
  },
  submitText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  backButton: {
    padding: 15,
    alignItems: 'center',
    marginTop: 10,
  },
  backText: {
    color: '#5146E5',
    fontWeight: '600',
  },
  mapButton: {
    backgroundColor: '#EEEDFF',
    padding: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  mapButtonText: {
    color: '#5146E5',
    fontSize: 14,
    fontWeight: 'bold',
  },
  pinInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingHorizontal: 4,
  },
  pinInfoText: {
    color: '#159B78',
    fontSize: 12,
    fontWeight: '600',
  },
  clearPinText: {
    color: '#E04B59',
    fontSize: 12,
    fontWeight: '600',
  },
});
