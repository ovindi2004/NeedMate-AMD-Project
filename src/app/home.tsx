
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';

import { Redirect, router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { logoutUser } from '@/services/authService';
import { showAlert } from '@/utils/alert';

export default function HomeScreen() {
  const { user, loading } = useAuth();

  if (!loading && !user) {
    return <Redirect href="/" />;
  }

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
});
