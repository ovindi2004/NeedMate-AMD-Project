import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Link, router } from 'expo-router';

import { CustomButton } from '@/components/CustomButton';
import { CustomInput } from '@/components/CustomInput';
import { useAuth } from '@/context/AuthContext';
import { useNeedMateTheme } from '@/hooks/use-theme';
import { isValidPhoneNumber, registerUser } from '@/services/authService';
import { showAlert } from '@/utils/alert';

export default function RegisterScreen() {
  const { refreshUser } = useAuth();
  const { colors } = useNeedMateTheme();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!name.trim() || !phone.trim() || !email.trim() || !password) {
      showAlert('Missing details', 'Please fill all fields.');
      return;
    }

    if (!isValidPhoneNumber(phone.trim())) {
      showAlert(
        'Invalid phone number',
        'Please enter a valid phone number (7 to 15 digits).'
      );
      return;
    }

    if (password.length < 6) {
      showAlert('Weak password', 'Password must have at least 6 characters.');
      return;
    }

    try {
      setLoading(true);
      await registerUser(name.trim(), email.trim(), password, phone.trim());
      await refreshUser();
      showAlert('Success', 'Your account has been created!', () => {
        router.replace('/home');
      });
    } catch (error: any) {
      showAlert('Registration failed', error?.message || 'Unable to register.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { backgroundColor: colors.background },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={[colors.headerGradientStart, colors.headerGradientEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.navyHeader}
        >
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backRow}
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>
          <Text style={styles.brand}>
            Need<Text style={{ color: colors.accent }}>Mate</Text>
          </Text>
          <Text style={styles.heading}>Create Account</Text>
          <Text style={styles.subtitle}>
            Join our community and help someone today.
          </Text>
        </LinearGradient>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <CustomInput
            label="Full Name"
            placeholder="Enter your name"
            leftIcon="person-outline"
            value={name}
            onChangeText={setName}
          />

          <CustomInput
            label="Phone Number"
            placeholder="Enter your phone number (e.g. +94771234567)"
            leftIcon="call-outline"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />

          <CustomInput
            label="Email Address"
            placeholder="Enter your email"
            leftIcon="mail-outline"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <CustomInput
            label="Password"
            placeholder="Create a password (min. 6 characters)"
            leftIcon="lock-closed-outline"
            value={password}
            onChangeText={setPassword}
            isPassword
          />

          <CustomButton
            title="Create Account"
            onPress={() => void handleRegister()}
            loading={loading}
            variant="primary"
            style={styles.registerBtn}
          />

          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: colors.textSecondary }]}>
              Already have an account?{' '}
            </Text>
            <Link
              href="/login"
              style={[styles.link, { color: colors.primary }]}
            >
              Login
            </Link>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 32,
  },
  navyHeader: {
    paddingTop: 56,
    paddingHorizontal: 24,
    paddingBottom: 36,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
  },
  backText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  brand: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 14,
  },
  heading: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  subtitle: {
    fontSize: 14,
    color: '#C8D6E5',
    marginTop: 6,
  },
  card: {
    marginHorizontal: 20,
    marginTop: -18,
    padding: 22,
    borderRadius: 22,
    borderWidth: 1,
    elevation: 4,
  },
  registerBtn: {
    marginTop: 6,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 22,
  },
  footerText: {
    fontSize: 14,
  },
  link: {
    fontSize: 14,
    fontWeight: '700',
  },
});
