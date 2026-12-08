import React, { memo } from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useNeedMateTheme } from '@/hooks/use-theme';
import type { HelpRequest } from '@/types/request';

export interface RequestCardProps {
  item: HelpRequest & { imageUrl?: string };
  currentUserId?: string | null;
  isAccepting?: boolean;
  onPressPost: (item: HelpRequest) => void;
  onAcceptHelp: (item: HelpRequest) => void;
}

const getInitials = (name?: string | null): string => {
  const clean = (name || 'NM').trim();
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
};

const formatPostedTime = (isoString?: string): string => {
  if (!isoString) return 'Recently';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Recently';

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

const getCategoryIcon = (
  category: string
): React.ComponentProps<typeof Ionicons>['name'] => {
  switch (category) {
    case 'Groceries':
      return 'cart-outline';
    case 'Medicine':
      return 'medkit-outline';
    case 'Transport':
      return 'car-outline';
    case 'Education':
      return 'book-outline';
    case 'Household':
      return 'home-outline';
    default:
      return 'pricetag-outline';
  }
};

function RequestCardComponent({
  item,
  currentUserId,
  isAccepting = false,
  onPressPost,
  onAcceptHelp,
}: RequestCardProps) {
  const { colors, isDark } = useNeedMateTheme();

  const isOwner = Boolean(currentUserId && item.userId === currentUserId);
  const isOpen = item.status === 'OPEN';
  const canAccept = isOpen && !isOwner;

  const statusColor =
    item.status === 'OPEN'
      ? colors.success
      : item.status === 'ACCEPTED'
      ? colors.primary
      : colors.textSecondary;

  const statusSoftBg =
    item.status === 'OPEN'
      ? colors.successSoft
      : item.status === 'ACCEPTED'
      ? colors.primarySoft
      : colors.secondarySoft;

  return (
    <TouchableOpacity
      activeOpacity={0.92}
      onPress={() => onPressPost(item)}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          shadowColor: isDark ? '#000000' : '#092B4C',
        },
      ]}
    >
      {/* Post Header: Avatar + Author + Time + Status */}
      <View style={styles.postHeader}>
        <View style={styles.authorRow}>
          <View
            style={[
              styles.avatar,
              {
                backgroundColor: isOwner ? colors.secondary : colors.primary,
              },
            ]}
          >
            <Text style={styles.avatarText}>{getInitials(item.userName)}</Text>
          </View>

          <View style={styles.authorMeta}>
            <View style={styles.nameLine}>
              <Text
                style={[styles.authorName, { color: colors.textPrimary }]}
                numberOfLines={1}
              >
                {item.userName || 'Community Member'}
              </Text>
              {isOwner && (
                <View
                  style={[
                    styles.youPill,
                    { backgroundColor: colors.secondarySoft },
                  ]}
                >
                  <Text
                    style={[
                      styles.youPillText,
                      { color: isDark ? colors.textPrimary : colors.secondary },
                    ]}
                  >
                    You
                  </Text>
                </View>
              )}
            </View>
            <View style={styles.subMetaRow}>
              <Text style={[styles.timeText, { color: colors.textSecondary }]}>
                {formatPostedTime(item.createdAt)}
              </Text>
              <Text style={[styles.dotText, { color: colors.textSecondary }]}>
                •
              </Text>
              <View style={styles.categoryInline}>
                <Ionicons
                  name={getCategoryIcon(item.category)}
                  size={12}
                  color={colors.primary}
                />
                <Text style={[styles.categoryInlineText, { color: colors.primary }]}>
                  {item.category}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={[styles.statusBadge, { backgroundColor: statusSoftBg }]}>
          <Ionicons name="ellipse" size={7} color={statusColor} />
          <Text style={[styles.statusText, { color: statusColor }]}>
            {item.status}
          </Text>
        </View>
      </View>

      {/* Post Body: Title + Description + Optional Image */}
      <Text style={[styles.title, { color: colors.textPrimary }]}>
        {item.title}
      </Text>
      <Text
        style={[styles.description, { color: colors.textSecondary }]}
        numberOfLines={4}
      >
        {item.description}
      </Text>

      {Boolean(item.imageUrl) && (
        <Image
          source={{ uri: item.imageUrl }}
          style={styles.postImage}
          resizeMode="cover"
        />
      )}

      {/* Location & Needed Date Strip */}
      <View
        style={[
          styles.detailsStrip,
          {
            backgroundColor: isDark ? colors.surfaceMuted : colors.background,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={styles.detailItem}>
          <Ionicons name="location-outline" size={15} color={colors.primary} />
          <Text
            style={[styles.detailText, { color: colors.textPrimary }]}
            numberOfLines={1}
          >
            {item.location}
          </Text>
        </View>
        <View style={styles.detailItem}>
          <Ionicons name="calendar-outline" size={15} color={colors.primary} />
          <Text
            style={[styles.detailText, { color: colors.textSecondary }]}
            numberOfLines={1}
          >
            Needed: {item.neededDate}
          </Text>
        </View>
      </View>

      {/* Post Footer / Action Bar */}
      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        {canAccept ? (
          <TouchableOpacity
            style={[
              styles.acceptButton,
              { backgroundColor: colors.primary },
              isAccepting && styles.disabledButton,
            ]}
            onPress={() => onAcceptHelp(item)}
            disabled={isAccepting}
            activeOpacity={0.85}
          >
            {isAccepting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="hand-left-outline" size={18} color="#FFFFFF" />
                <Text style={styles.acceptButtonText}>Accept Help</Text>
              </>
            )}
          </TouchableOpacity>
        ) : isOwner ? (
          <View style={styles.ownerFooterRow}>
            <View style={styles.ownerNoteRow}>
              <Ionicons
                name="person-circle-outline"
                size={16}
                color={colors.textSecondary}
              />
              <Text
                style={[styles.ownerNoteText, { color: colors.textSecondary }]}
              >
                Your request
              </Text>
            </View>
            <View style={styles.viewDetailsRow}>
              <Text style={[styles.viewDetailsText, { color: colors.primary }]}>
                {isOpen ? 'Edit Request' : 'View Details'}
              </Text>
              <Ionicons
                name="chevron-forward"
                size={15}
                color={colors.primary}
              />
            </View>
          </View>
        ) : (
          <View style={styles.ownerFooterRow}>
            <Text
              style={[styles.ownerNoteText, { color: colors.textSecondary }]}
            >
              {item.status === 'ACCEPTED'
                ? 'Already accepted by a helper'
                : 'Completed'}
            </Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

export const RequestCard = memo(RequestCardComponent);

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  authorMeta: {
    flex: 1,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  authorName: {
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  youPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  youPillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  subMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
    flexWrap: 'wrap',
  },
  timeText: {
    fontSize: 12,
  },
  dotText: {
    fontSize: 12,
  },
  categoryInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  categoryInlineText: {
    fontSize: 12,
    fontWeight: '700',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '800',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 23,
    marginBottom: 6,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  postImage: {
    width: '100%',
    height: 190,
    borderRadius: 12,
    marginBottom: 12,
  },
  detailsStrip: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  footer: {
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 12,
  },
  acceptButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
  },
  acceptButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.6,
  },
  ownerFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  ownerNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ownerNoteText: {
    fontSize: 13,
    fontWeight: '600',
  },
  viewDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewDetailsText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
