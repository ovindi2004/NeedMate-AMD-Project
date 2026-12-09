import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationContext';
import { useNeedMateTheme } from '@/hooks/use-theme';
import type { AppNotification, NotificationType } from '@/types/notification';

const formatTimeAgo = (isoString: string): string => {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';

  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;

  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
};

const getNotificationVisual = (
  type: NotificationType,
  colors: ReturnType<typeof useNeedMateTheme>['colors']
): {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  iconColor: string;
  badgeBg: string;
} => {
  switch (type) {
    case 'request_accepted':
      return {
        icon: 'checkmark-circle',
        iconColor: colors.success,
        badgeBg: colors.successSoft,
      };
    case 'request_completed':
      return {
        icon: 'ribbon',
        iconColor: colors.primary,
        badgeBg: colors.primarySoft,
      };
    case 'new_message':
      return {
        icon: 'chatbubble-ellipses',
        iconColor: colors.primary,
        badgeBg: colors.primarySoft,
      };
    default:
      return {
        icon: 'notifications',
        iconColor: colors.secondary,
        badgeBg: colors.secondarySoft,
      };
  }
};

export default function NotificationsScreen() {
  const { user, loading: authLoading } = useAuth();
  const {
    notifications,
    unreadCount,
    loading,
    error,
    markAsRead,
    markAllAsRead,
  } = useNotifications();
  const { colors, isDark } = useNeedMateTheme();

  const handlePressNotification = useCallback(
    async (item: AppNotification) => {
      if (!item.isRead) {
        await markAsRead(item.id);
      }

      if (!item.relatedRequestId) {
        return;
      }

      if (item.type === 'new_message') {
        router.push({
          pathname: '/chat',
          params: { id: item.relatedRequestId },
        });
        return;
      }

      router.push({
        pathname: '/contact-details',
        params: { id: item.relatedRequestId },
      });
    },
    [markAsRead]
  );

  if (!authLoading && !user) {
    return <Redirect href="/" />;
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Purple Gradient Header */}
      <LinearGradient
        colors={[colors.headerGradientStart, colors.headerGradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.navyHeader}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backTouch}
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>Notifications</Text>
          {unreadCount > 0 && (
            <View
              style={[styles.headerPill, { backgroundColor: colors.accent }]}
            >
              <Text style={styles.headerPillText}>{unreadCount} new</Text>
            </View>
          )}
        </View>

        {unreadCount > 0 ? (
          <TouchableOpacity
            onPress={() => void markAllAsRead()}
            style={styles.markAllBtn}
            accessibilityLabel="Mark all notifications as read"
          >
            <Ionicons name="checkmark-done" size={18} color="#FFFFFF" />
            <Text style={styles.markAllText}>Read all</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.headerRightSpacer} />
        )}
      </LinearGradient>

      {authLoading || loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
            Loading notifications...
          </Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.listContent,
            notifications.length === 0 && styles.emptyListContent,
          ]}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            error ? (
              <View
                style={[
                  styles.errorBanner,
                  {
                    backgroundColor: colors.dangerSoft,
                    borderColor: colors.danger,
                  },
                ]}
              >
                <Ionicons
                  name="alert-circle-outline"
                  size={18}
                  color={colors.danger}
                />
                <Text style={[styles.errorText, { color: colors.danger }]}>
                  {error}
                </Text>
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.emptyIconCircle,
                  { backgroundColor: colors.primarySoft },
                ]}
              >
                <Ionicons
                  name="notifications-off-outline"
                  size={34}
                  color={colors.primary}
                />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                No Notifications Yet
              </Text>
              <Text
                style={[
                  styles.emptyDescription,
                  { color: colors.textSecondary },
                ]}
              >
                You&apos;ll see updates here when someone accepts your request,
                completes a task, or sends you a chat message.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const visual = getNotificationVisual(item.type, colors);
            const isUnread = !item.isRead;

            return (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => void handlePressNotification(item)}
                style={[
                  styles.card,
                  {
                    backgroundColor: isUnread
                      ? isDark
                        ? colors.surfaceMuted
                        : colors.primarySoft
                      : colors.surface,
                    borderColor: isUnread ? colors.primary : colors.border,
                  },
                ]}
              >
                <View
                  style={[
                    styles.iconCircle,
                    { backgroundColor: visual.badgeBg },
                  ]}
                >
                  <Ionicons
                    name={visual.icon}
                    size={22}
                    color={visual.iconColor}
                  />
                </View>

                <View style={styles.cardBody}>
                  <View style={styles.cardTopRow}>
                    <Text
                      style={[
                        styles.cardTitle,
                        {
                          color: colors.textPrimary,
                          fontWeight: isUnread ? '800' : '700',
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {item.title}
                    </Text>
                    <Text
                      style={[styles.timeText, { color: colors.textSecondary }]}
                    >
                      {formatTimeAgo(item.createdAt)}
                    </Text>
                  </View>

                  <Text
                    style={[
                      styles.cardMessage,
                      { color: colors.textSecondary },
                    ]}
                    numberOfLines={3}
                  >
                    {item.message}
                  </Text>
                </View>

                {isUnread && (
                  <View
                    style={[
                      styles.unreadDot,
                      { backgroundColor: colors.primary },
                    ]}
                  />
                )}
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  navyHeader: {
    paddingTop: Platform.OS === 'web' ? 18 : 50,
    paddingBottom: 16,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  backTouch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  headerTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
  },
  headerPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  headerPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  markAllText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  headerRightSpacer: {
    width: 36,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
  },
  listContent: {
    padding: 16,
    paddingBottom: 28,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  emptyCard: {
    padding: 28,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  emptyDescription: {
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 8,
    fontSize: 14,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 10,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    flex: 1,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  cardTitle: {
    flex: 1,
    fontSize: 15,
  },
  timeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  cardMessage: {
    fontSize: 13,
    lineHeight: 19,
  },
  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
});
