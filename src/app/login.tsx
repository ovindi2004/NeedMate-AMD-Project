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
import { Link, router } from 'expo-router';

import { CustomButton } from '@/components/CustomButton';
import { CustomInput } from '@/components/CustomInput';
import { NeedMateLogo } from '@/components/NeedMateLogo';
import { useNeedMateTheme } from '@/hooks/use-theme';
import { loginUser } from '@/services/authService';
import { showAlert } from '@/utils/alert';

export default function LoginScreen() {
  const { colors } = useNeedMateTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      showAlert('Missing details', 'Please enter your email and password.');
      return;
    }

    try {
      setLoading(true);
      await loginUser(email.trim(), password);
      router.replace('/home');
    } catch (error: any) {
      showAlert('Login failed', error?.message || 'Unable to login.');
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
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        <View style={styles.brandSection}>
          <NeedMateLogo size="md" />
          <Text style={[styles.heading, { color: colors.textPrimary }]}>
            Welcome Back!
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Sign in to continue
          </Text>
        </View>

        <View style={styles.formSection}>
          <CustomInput
            placeholder="Email Address"
            leftIcon="mail-outline"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <CustomInput
            placeholder="Password"
            leftIcon="lock-closed-outline"
            value={password}
            onChangeText={setPassword}
            isPassword
          />

          <CustomButton
            title="Login"
            onPress={() => void handleLogin()}
            loading={loading}
            variant="primary"
            style={styles.loginBtn}
          />

          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: colors.textSecondary }]}>
              Don&apos;t have an account?{' '}
            </Text>
            <Link
              href="/register"
              style={[styles.link, { color: colors.primary }]}
            >
              Register
            </Link>
          </View>
        </View>

        {/* Bottom decorative wave accent */}
        <View style={styles.bottomWaveWrap}>
          <View
            style={[
              styles.bottomWaveOrange,
              { backgroundColor: colors.primary },
            ]}
          />
          <View
            style={[
              styles.bottomWaveNavy,
              { backgroundColor: colors.headerBackground },
            ]}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  topBar: {
    paddingTop: 52,
    paddingHorizontal: 20,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandSection: {
    alignItems: 'center',
    paddingHorizontal: 24,
    marginTop: 8,
    marginBottom: 22,
  },
  heading: {
    fontSize: 26,
    fontWeight: '800',
    marginTop: 18,
  },
  subtitle: {
    fontSize: 14,
    marginTop: 4,
  },
  formSection: {
    paddingHorizontal: 24,
  },
  loginBtn: {
    marginTop: 8,
    borderRadius: 28,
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
  bottomWaveWrap: {
    height: 54,
    marginTop: 28,
    overflow: 'hidden',
    position: 'relative',
  },
  bottomWaveOrange: {
    position: 'absolute',
    left: -30,
    right: -30,
    bottom: -18,
    height: 52,
    borderTopLeftRadius: 120,
    borderTopRightRadius: 120,
  },
  bottomWaveNavy: {
    position: 'absolute',
    left: -20,
    right: -20,
    bottom: -28,
    height: 48,
    borderTopLeftRadius: 140,
    borderTopRightRadius: 100,
  },
});
