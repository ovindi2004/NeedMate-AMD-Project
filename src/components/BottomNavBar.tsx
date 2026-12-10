import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';

import { useNotifications } from '@/context/NotificationContext';
import { useNeedMateTheme } from '@/hooks/use-theme';

export type BottomTabKey = 'home' | 'explore' | 'create' | 'requests' | 'profile';

interface BottomNavBarProps {
  activeTab: BottomTabKey;
}

const LEFT_TABS: Array<{
  key: 'home' | 'explore';
  label: string;
  activeIcon: React.ComponentProps<typeof Ionicons>['name'];
  inactiveIcon: React.ComponentProps<typeof Ionicons>['name'];
  route: '/home' | '/available-requests';
}> = [
  {
    key: 'home',
    label: 'Home',
    activeIcon: 'home',
    inactiveIcon: 'home-outline',
    route: '/home',
  },
  {
    key: 'explore',
    label: 'Explore',
    activeIcon: 'search',
    inactiveIcon: 'search-outline',
    route: '/available-requests',
  },
];

const RIGHT_TABS: Array<{
  key: 'requests' | 'profile';
  label: string;
  activeIcon: React.ComponentProps<typeof Ionicons>['name'];
  inactiveIcon: React.ComponentProps<typeof Ionicons>['name'];
  route: '/my-requests' | '/profile';
}> = [
  {
    key: 'requests',
    label: 'Requests',
    activeIcon: 'chatbubbles',
    inactiveIcon: 'chatbubbles-outline',
    route: '/my-requests',
  },
  {
    key: 'profile',
    label: 'Profile',
    activeIcon: 'person',
    inactiveIcon: 'person-outline',
    route: '/profile',
  },
];

export function BottomNavBar({ activeTab }: BottomNavBarProps) {
  const { colors } = useNeedMateTheme();
  const { unreadCount } = useNotifications();

  const renderTab = (tab: (typeof LEFT_TABS)[number] | (typeof RIGHT_TABS)[number]) => {
    const isActive = tab.key === activeTab;
    const iconColor = isActive ? colors.tabBarActive : colors.tabBarInactive;

    return (
      <TouchableOpacity
        key={tab.key}
        style={styles.tabItem}
        onPress={() => {
          if (!isActive) {
            router.replace(tab.route);
          }
        }}
        activeOpacity={0.8}
      >
        <View style={styles.iconWrap}>
          <Ionicons
            name={isActive ? tab.activeIcon : tab.inactiveIcon}
            size={22}
            color={iconColor}
          />
          {tab.key === 'requests' && unreadCount > 0 && (
            <View style={[styles.badge, { backgroundColor: colors.danger }]}>
              <Text style={styles.badgeText}>
                {unreadCount > 9 ? '9+' : unreadCount}
              </Text>
            </View>
          )}
        </View>
        <Text
          style={[
            styles.tabLabel,
            {
              color: iconColor,
              fontWeight: isActive ? '700' : '500',
            },
          ]}
        >
          {tab.label}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.tabBarBg,
          borderTopColor: colors.border,
        },
      ]}
    >
      {LEFT_TABS.map(renderTab)}

      <TouchableOpacity
        style={styles.centerSlot}
        onPress={() => {
          if (activeTab !== 'create') {
            router.push('/create-request');
          }
        }}
        activeOpacity={0.88}
        accessibilityLabel="Create Request"
      >
        <LinearGradient
          colors={[colors.primaryLight, colors.primaryDark]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.centerFab, { borderColor: colors.tabBarBg }]}
        >
          <Ionicons name="add" size={28} color="#FFFFFF" />
        </LinearGradient>
      </TouchableOpacity>

      {RIGHT_TABS.map(renderTab)}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 8,
    paddingBottom: 14,
    paddingHorizontal: 8,
    borderTopWidth: 1,
    shadowColor: '#3B1D7A',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 10,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  iconWrap: {
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -8,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  tabLabel: {
    fontSize: 11,
  },
  centerSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -22,
  },
  centerFab: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#5B21B6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.32,
    shadowRadius: 10,
    elevation: 8,
  },
});
