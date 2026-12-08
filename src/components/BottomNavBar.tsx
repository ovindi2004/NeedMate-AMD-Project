import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { useNeedMateTheme } from '@/hooks/use-theme';

export type BottomTabKey = 'home' | 'explore' | 'create' | 'requests' | 'profile';

interface BottomNavBarProps {
  activeTab: BottomTabKey;
}

const TABS: Array<{
  key: 'home' | 'explore' | 'requests' | 'profile';
  label: string;
  activeIcon: React.ComponentProps<typeof Ionicons>['name'];
  inactiveIcon: React.ComponentProps<typeof Ionicons>['name'];
  route: '/home' | '/available-requests' | '/my-requests' | '/profile';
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
  const { colors, isDark } = useNeedMateTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
      ]}
    >
      {TABS.map((tab) => {
        const isActive = tab.key === activeTab;
        const iconColor = isActive
          ? colors.primary
          : isDark
          ? colors.textSecondary
          : colors.secondary;

        return (
          <TouchableOpacity
            key={tab.key}
            style={styles.tabItem}
            onPress={() => {
              if (!isActive) {
                router.push(tab.route);
              }
            }}
            activeOpacity={0.8}
          >
            <Ionicons
              name={isActive ? tab.activeIcon : tab.inactiveIcon}
              size={22}
              color={iconColor}
            />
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
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 10,
    paddingBottom: 14,
    paddingHorizontal: 8,
    borderTopWidth: 1,
    shadowColor: '#092B4C',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  tabLabel: {
    fontSize: 11,
  },
});
