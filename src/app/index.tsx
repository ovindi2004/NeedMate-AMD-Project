import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, router } from 'expo-router';

import { NeedMateLogo } from '@/components/NeedMateLogo';
import { useAuth } from '@/context/AuthContext';
import { useNeedMateTheme } from '@/hooks/use-theme';

export default function WelcomeScreen() {
  const { user, loading } = useAuth();
  const { colors, isDark } = useNeedMateTheme();
  const { height } = useWindowDimensions();
  const isCompactHeight = height < 720;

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
    <LinearGradient
      colors={[colors.headerGradientStart, colors.headerGradientEnd, colors.primaryDark]}
      start={{ x: 0.1, y: 0 }}
      end={{ x: 0.9, y: 1 }}
      style={styles.gradientRoot}
    >
      {/* Non-interactive decorative background shapes */}
      <View pointerEvents="none" style={styles.decorLayer}>
        <View
          style={[
            styles.topAccent,
            { backgroundColor: colors.accentLight },
          ]}
        />
        <View
          style={[
            styles.midAccent,
            { backgroundColor: colors.primaryLight },
          ]}
        />
        <View
          style={[
            styles.bottomAccent,
            { backgroundColor: colors.accent },
          ]}
        />
      </View>

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.container,
            isCompactHeight && styles.containerCompact,
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[
              styles.heroSection,
              isCompactHeight && styles.heroSectionCompact,
            ]}
          >
            <NeedMateLogo size={isCompactHeight ? 'md' : 'lg'} lightWordmark />

            <Text
              style={[
                styles.title,
                isCompactHeight && styles.titleCompact,
              ]}
            >
              Helping Hands,{'\n'}Stronger Communities.
            </Text>

            <Text style={styles.description}>
              Need a little help or ready to lend a hand? Connect safely with
              people in your community through NeedMate.
            </Text>

            {/* Community Illustration Card */}
            <View
              style={[
                styles.illustrationCard,
                isCompactHeight && styles.illustrationCardCompact,
                {
                  backgroundColor: isDark
                    ? 'rgba(29, 19, 56, 0.88)'
                    : 'rgba(255, 255, 255, 0.96)',
                  borderColor: 'rgba(255, 255, 255, 0.28)',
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
                    { backgroundColor: colors.accentSoft },
                  ]}
                >
                  <Ionicons name="location-outline" size={14} color={colors.accent} />
                  <Text style={[styles.floatingPillText, { color: colors.accent }]}>
                    Local Support
                  </Text>
                </View>
              </View>

              <LinearGradient
                colors={[colors.accentLight, colors.accent]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.handshakeCircle}
              >
                <FontAwesome5 name="hands-helping" size={30} color="#FFFFFF" />
              </LinearGradient>

              <Text
                style={[
                  styles.illustrationCaption,
                  { color: isDark ? colors.textPrimary : colors.secondary },
                ]}
              >
                Neighbors and students supporting each other every day
              </Text>
            </View>
          </View>

          {/* Bottom Action Panel */}
          <View
            style={[
              styles.bottomPanel,
              isCompactHeight && styles.bottomPanelCompact,
            ]}
          >
            <TouchableOpacity
              onPress={() => router.push('/register')}
              activeOpacity={0.88}
              style={styles.getStartedWrap}
            >
              <LinearGradient
                colors={[colors.accentLight, colors.accent]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.getStartedBtn}
              >
                <Text style={styles.getStartedText}>Get Started</Text>
                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.loginBtn}
              onPress={() => router.push('/login')}
              activeOpacity={0.85}
            >
              <Text style={styles.loginBtnText}>Login</Text>
            </TouchableOpacity>

            <Text style={styles.footer}>
              Find • Help • Connect
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradientRoot: {
    flex: 1,
    position: 'relative',
  },
  decorLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
  },
  safeArea: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  containerCompact: {
    paddingVertical: 4,
  },
  topAccent: {
    position: 'absolute',
    top: -90,
    right: -70,
    width: 220,
    height: 220,
    borderRadius: 110,
    opacity: 0.14,
  },
  midAccent: {
    position: 'absolute',
    top: '34%',
    left: -100,
    width: 190,
    height: 190,
    borderRadius: 95,
    opacity: 0.14,
  },
  bottomAccent: {
    position: 'absolute',
    bottom: -95,
    right: -65,
    width: 210,
    height: 210,
    borderRadius: 105,
    opacity: 0.12,
  },
  heroSection: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    paddingTop: 22,
    paddingHorizontal: 24,
    paddingBottom: 16,
    alignItems: 'center',
  },
  heroSectionCompact: {
    paddingTop: 10,
    paddingBottom: 10,
  },
  title: {
    fontSize: 27,
    fontWeight: '800',
    lineHeight: 35,
    textAlign: 'center',
    marginTop: 18,
    color: '#FFFFFF',
  },
  titleCompact: {
    fontSize: 24,
    lineHeight: 31,
    marginTop: 12,
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 10,
    paddingHorizontal: 10,
    color: '#DDD6FE',
  },
  illustrationCard: {
    width: '100%',
    borderRadius: 22,
    borderWidth: 1,
    paddingVertical: 20,
    paddingHorizontal: 18,
    marginTop: 24,
    alignItems: 'center',
    shadowColor: '#1B1336',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 4,
  },
  illustrationCardCompact: {
    paddingVertical: 15,
    marginTop: 16,
  },
  illustrationRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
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
    width: 74,
    height: 74,
    borderRadius: 37,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  illustrationCaption: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 19,
  },
  bottomPanel: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    paddingTop: 16,
    paddingHorizontal: 24,
    paddingBottom: 22,
    gap: 12,
  },
  bottomPanelCompact: {
    paddingTop: 10,
    paddingBottom: 14,
    gap: 10,
  },
  getStartedWrap: {
    borderRadius: 28,
    shadowColor: '#F5820B',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  getStartedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 28,
  },
  getStartedText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  loginBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  loginBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  footer: {
    textAlign: 'center',
    marginTop: 6,
    fontSize: 12,
    fontWeight: '600',
    color: '#DDD6FE',
    letterSpacing: 0.6,
  },
});
