import { useEffect, useState } from 'react';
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
import { Redirect, router, useLocalSearchParams } from 'expo-router';

import { REQUEST_CATEGORIES } from '@/constants/categories';
import { useAuth } from '@/context/AuthContext';
import { getRequestById, updateRequestDetails } from '@/services/requestService';
import { showAlert } from '@/utils/alert';

export default function EditRequestScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { user, loading: authLoading } = useAuth();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [neededDate, setNeededDate] = useState('');
  const [loadingRequest, setLoadingRequest] = useState(true);
  const [saving, setSaving] = useState(false);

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
      loadRequest();
    }
  }, [authLoading, id, user]);

  if (!authLoading && !user) {
    return <Redirect href="/" />;
  }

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
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#5146E5" />
        <Text style={styles.loadingText}>Loading request details...</Text>
      </View>
    );
  }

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
        <Text style={styles.heading}>Edit Help Request</Text>
        <Text style={styles.subtitle}>
          Update the details of your open request.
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

        <Text style={styles.label}>Date Help Needed</Text>
        <TextInput
          style={styles.input}
          placeholder="YYYY-MM-DD (e.g. 2026-12-10)"
          value={neededDate}
          onChangeText={setNeededDate}
        />

        <TouchableOpacity
          style={[styles.submitButton, saving && styles.disabledButton]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitText}>Save Changes</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
          disabled={saving}
        >
          <Text style={styles.backText}>Cancel</Text>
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
  center: {
    flex: 1,
    backgroundColor: '#F5F7FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#777',
    marginTop: 12,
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
  disabledButton: {
    opacity: 0.6,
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
});
