import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { Redirect, router } from 'expo-router';

import { NeedMateLogo } from '@/components/NeedMateLogo';
import { useAuth } from '@/context/AuthContext';
import { useNeedMateTheme } from '@/hooks/use-theme';

export default function WelcomeScreen() {
  const { user, loading } = useAuth();
  const { colors, isDark } = useNeedMateTheme();

  if (loading) {
    return (
      <View
        style={[styles.loadingContainer, { backgroundColor: colors.background }]}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (user) {
    return <Redirect href="/home" />;
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[
        styles.container,
        { backgroundColor: colors.background },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Top-left decorative orange accent */}
      <View
        style={[
          styles.topAccent,
          { backgroundColor: colors.primary },
        ]}
      />

      <View style={styles.heroSection}>
        <NeedMateLogo size="lg" />

        <Text style={[styles.title, { color: colors.textPrimary }]}>
          Helping Hands,{'\n'}Stronger Communities.
        </Text>

        <Text style={[styles.description, { color: colors.textSecondary }]}>
          Need a little help or ready to lend a hand? Connect safely with
          people in your community through NeedMate.
        </Text>

        {/* Community Illustration Card */}
        <View
          style={[
            styles.illustrationCard,
            {
              backgroundColor: isDark ? colors.surface : '#FFFFFF',
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.illustrationRow}>
            <View
              style={[
                styles.floatingPill,
                { backgroundColor: colors.primarySoft },
              ]}
            >
              <Ionicons name="people-outline" size={14} color={colors.primary} />
              <Text style={[styles.floatingPillText, { color: colors.primary }]}>
                Community Help
              </Text>
            </View>
            <View
              style={[
                styles.floatingPill,
                { backgroundColor: colors.successSoft },
              ]}
            >
              <Ionicons name="location-outline" size={14} color={colors.success} />
              <Text style={[styles.floatingPillText, { color: colors.success }]}>
                Local Support
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.handshakeCircle,
              { backgroundColor: colors.primarySoft },
            ]}
          >
            <FontAwesome5
              name="hands-helping"
              size={38}
              color={colors.secondary}
            />
          </View>

          <Text style={[styles.illustrationCaption, { color: colors.textSecondary }]}>
            Neighbors and students supporting each other every day
          </Text>
        </View>
      </View>

      {/* Deep Navy Bottom Action Wave */}
      <View
        style={[
          styles.bottomPanel,
          { backgroundColor: colors.headerBackground },
        ]}
      >
        <TouchableOpacity
          style={[styles.getStartedBtn, { backgroundColor: colors.primary }]}
          onPress={() => router.push('/register')}
          activeOpacity={0.85}
        >
          <Text style={styles.getStartedText}>Get Started</Text>
          <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.loginBtn}
          onPress={() => router.push('/login')}
          activeOpacity={0.85}
        >
          <Text style={styles.loginBtnText}>Login</Text>
        </TouchableOpacity>

        <Text style={[styles.footer, { color: colors.headerSubtext }]}>
          Together, we can make a difference.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  topAccent: {
    position: 'absolute',
    top: -60,
    left: -40,
    width: 170,
    height: 140,
    borderBottomRightRadius: 110,
    opacity: 0.9,
  },
  heroSection: {
    paddingTop: 68,
    paddingHorizontal: 24,
    paddingBottom: 24,
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    lineHeight: 36,
    textAlign: 'center',
    marginTop: 14,
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 10,
    paddingHorizontal: 8,
  },
  illustrationCard: {
    width: '100%',
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    marginTop: 22,
    alignItems: 'center',
    shadowColor: '#092B4C',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  illustrationRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  floatingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  floatingPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  handshakeCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  illustrationCaption: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  bottomPanel: {
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    paddingTop: 28,
    paddingHorizontal: 24,
    paddingBottom: 34,
    gap: 12,
  },
  getStartedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  getStartedText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  loginBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.45)',
  },
  loginBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  footer: {
    textAlign: 'center',
    marginTop: 4,
    fontSize: 12,
  },
});
