
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';

import { Redirect, router, useFocusEffect } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import {
  getUserProfile,
  isValidPhoneNumber,
  logoutUser,
  upsertUserPhone,
} from '@/services/authService';
import { showAlert } from '@/utils/alert';

export default function HomeScreen() {
  const { user, loading } = useAuth();
  const [missingPhone, setMissingPhone] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const [savingPhone, setSavingPhone] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (loading || !user) return;

      let active = true;
      const checkProfilePhone = async () => {
        try {
          const profile = await getUserProfile(user.uid);
          if (!active) return;
          setMissingPhone(!profile?.phone?.trim());
        } catch {
          // Do not block Home screen if profile check fails offline.
        }
      };

      void checkProfilePhone();
      return () => {
        active = false;
      };
    }, [loading, user])
  );

  if (!loading && !user) {
    return <Redirect href="/" />;
  }

  const handleSavePhone = async () => {
    if (!user) return;
    const trimmed = phoneInput.trim();
    if (!isValidPhoneNumber(trimmed)) {
      showAlert(
        'Invalid Phone Number',
        'Please enter a valid phone number (7 to 15 digits).'
      );
      return;
    }

    try {
      setSavingPhone(true);
      await upsertUserPhone(
        user.uid,
        user.displayName || user.email || 'NeedMate User',
        user.email || '',
        trimmed
      );
      setMissingPhone(false);
      setPhoneInput('');
      showAlert('Saved', 'Your contact phone number has been saved.');
    } catch (error: any) {
      showAlert(
        'Save Failed',
        error?.message || 'Unable to save your phone number.'
      );
    } finally {
      setSavingPhone(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
      router.replace('/');
    } catch (error: any) {
      showAlert('Logout Failed', error?.message || 'Unable to logout.');
    }
  };

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.logo}>NeedMate</Text>
          <Text style={styles.welcome}>Hello,</Text>
          <Text style={styles.name}>
            {user?.displayName || 'Friend'} 👋
          </Text>
        </View>

        <TouchableOpacity onPress={handleLogout}>
          <Text style={styles.logout}>Logout</Text>
        </TouchableOpacity>
      </View>

      {/* Hero Section */}
      <View style={styles.hero}>
        <Text style={styles.heroTitle}>
          Helping Hands,{'\n'}Stronger Communities.
        </Text>

        <Text style={styles.heroDescription}>
          Together, we can make everyday life easier.
        </Text>
      </View>

      {missingPhone && (
        <View style={styles.phoneCard}>
          <Text style={styles.phoneCardTitle}>
            📞 Add Your Contact Phone Number
          </Text>
          <Text style={styles.phoneCardSubtitle}>
            Shared privately only with the owner or helper of an accepted
            request.
          </Text>
          <View style={styles.phoneInputRow}>
            <TextInput
              style={styles.phoneInput}
              placeholder="e.g. +94771234567"
              value={phoneInput}
              onChangeText={setPhoneInput}
              keyboardType="phone-pad"
            />
            <TouchableOpacity
              style={styles.phoneSaveButton}
              onPress={() => void handleSavePhone()}
              disabled={savingPhone}
            >
              {savingPhone ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.phoneSaveText}>Save</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}

      <Text style={styles.sectionTitle}>
        What do you need today?
      </Text>

      {/* Create Request */}
      <TouchableOpacity
        style={styles.primaryCard}
        onPress={() => router.push('/create-request')}
      >
        <Text style={styles.cardIcon}>🙋</Text>

        <Text style={styles.cardTitle}>I Need Help</Text>

        <Text style={styles.cardDescription}>
          Create a request and find someone who can help you.
        </Text>

        <Text style={styles.cardAction}>
          Create Request →
        </Text>
      </TouchableOpacity>

      {/* Available Requests */}
      <TouchableOpacity
        style={styles.secondaryCard}
        onPress={() => router.push('/available-requests')}
      >
        <Text style={styles.cardIcon}>🤝</Text>

        <Text style={styles.cardTitle}>I Want to Help</Text>

        <Text style={styles.cardDescription}>
          Explore requests and support people in your community.
        </Text>

        <Text style={styles.secondaryAction}>
          Explore Requests →
        </Text>
      </TouchableOpacity>

      {/* My Requests */}
      <TouchableOpacity
        style={styles.secondaryCard}
        onPress={() => router.push('/my-requests')}
      >
        <Text style={styles.cardIcon}>📋</Text>

        <Text style={styles.cardTitle}>My Requests</Text>

        <Text style={styles.cardDescription}>
          View and manage the help requests you have created.
        </Text>

        <Text style={styles.secondaryAction}>
          View My Requests →
        </Text>
      </TouchableOpacity>

      {/* Accepted Requests */}
      <TouchableOpacity
        style={styles.secondaryCard}
        onPress={() => router.push('/accepted-requests')}
      >
        <Text style={styles.cardIcon}>🙌</Text>

        <Text style={styles.cardTitle}>Accepted Requests</Text>

        <Text style={styles.cardDescription}>
          View help requests you have accepted to support others.
        </Text>

        <Text style={styles.secondaryAction}>
          View Accepted Requests →
        </Text>
      </TouchableOpacity>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Small help. Big difference. ❤️
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FF',
  },

  header: {
    padding: 25,
    paddingTop: 55,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  logo: {
    fontSize: 25,
    fontWeight: 'bold',
    color: '#5146E5',
    marginBottom: 15,
  },

  welcome: {
    fontSize: 16,
    color: '#777',
  },

  name: {
    fontSize: 23,
    fontWeight: 'bold',
    color: '#20244A',
  },

  logout: {
    color: '#E04B59',
    fontWeight: 'bold',
    fontSize: 15,
  },

  hero: {
    backgroundColor: '#5146E5',
    margin: 20,
    marginTop: 5,
    padding: 25,
    borderRadius: 20,
  },

  heroTitle: {
    color: '#FFFFFF',
    fontSize: 25,
    fontWeight: 'bold',
    lineHeight: 34,
  },

  heroDescription: {
    color: '#E5E3FF',
    fontSize: 14,
    marginTop: 12,
  },

  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#20244A',
    marginHorizontal: 25,
    marginTop: 15,
    marginBottom: 15,
  },

  primaryCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    padding: 22,
    borderRadius: 18,
    marginBottom: 15,
    elevation: 3,
  },

  secondaryCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    padding: 22,
    borderRadius: 18,
    marginBottom: 15,
    elevation: 3,
  },

  cardIcon: {
    fontSize: 32,
    marginBottom: 12,
  },

  cardTitle: {
    fontSize: 19,
    fontWeight: 'bold',
    color: '#20244A',
  },

  cardDescription: {
    color: '#777',
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
  },

  cardAction: {
    color: '#5146E5',
    fontWeight: 'bold',
    marginTop: 15,
  },

  secondaryAction: {
    color: '#159B78',
    fontWeight: 'bold',
    marginTop: 15,
  },

  footer: {
    alignItems: 'center',
    padding: 25,
  },

  footerText: {
    color: '#888',
    fontSize: 14,
  },

  phoneCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginBottom: 8,
    padding: 18,
    borderRadius: 18,
    elevation: 2,
  },

  phoneCardTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#20244A',
  },

  phoneCardSubtitle: {
    fontSize: 13,
    color: '#777',
    marginTop: 4,
    marginBottom: 12,
  },

  phoneInputRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },

  phoneInput: {
    flex: 1,
    backgroundColor: '#F5F7FF',
    borderWidth: 1,
    borderColor: '#E1E3EF',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
  },

  phoneSaveButton: {
    backgroundColor: '#5146E5',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },

  phoneSaveText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 14,
  },
});
