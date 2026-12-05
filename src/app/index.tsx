
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';

export default function WelcomeScreen() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#5146E5" />
      </View>
    );
  }

  if (user) {
    return <Redirect href="/home" />;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.logo}>NeedMate</Text>

      <Text style={styles.title}>
        Helping Hands,{'\n'}Stronger Communities.
      </Text>

      <Text style={styles.description}>
        Need a little help? Or ready to help someone?
        Connect with your community through NeedMate.
      </Text>

      <TouchableOpacity
        style={styles.loginButton}
        onPress={() => router.push('/login')}
      >
        <Text style={styles.loginText}>Login</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.registerButton}
        onPress={() => router.push('/register')}
      >
        <Text style={styles.registerText}>Create Account</Text>
      </TouchableOpacity>

      <Text style={styles.footer}>
        Together, we can make a difference.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FF',
    justifyContent: 'center',
    padding: 25,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#F5F7FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logo: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#5146E5',
    textAlign: 'center',
    marginBottom: 55,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#20244A',
    textAlign: 'center',
    marginBottom: 18,
  },
  description: {
    fontSize: 16,
    color: '#666A80',
    textAlign: 'center',
    lineHeight: 25,
    marginBottom: 40,
  },
  loginButton: {
    backgroundColor: '#5146E5',
    padding: 17,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 15,
  },
  loginText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: 'bold',
  },
  registerButton: {
    borderWidth: 2,
    borderColor: '#5146E5',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
  },
  registerText: {
    color: '#5146E5',
    fontSize: 17,
    fontWeight: 'bold',
  },
  footer: {
    textAlign: 'center',
    color: '#888888',
    marginTop: 45,
  },
});
