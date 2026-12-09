import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

interface UserAvatarProps {
  name?: string | null;
  photoUrl?: string | null;
  size?: number;
  backgroundColor?: string;
  textColor?: string;
  borderColor?: string;
  borderWidth?: number;
}

const getInitials = (name?: string | null): string => {
  const safe = (name || '').trim();
  if (!safe) return 'U';
  const parts = safe.split(/\s+/);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export function UserAvatar({
  name,
  photoUrl,
  size = 44,
  backgroundColor = '#5B21B6',
  textColor = '#FFFFFF',
  borderColor,
  borderWidth = 0,
}: UserAvatarProps) {
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [photoUrl]);

  const trimmedUrl = (photoUrl || '').trim();
  const showImage = Boolean(trimmedUrl && !imageError);
  const fontSize = Math.max(12, Math.round(size * 0.36));

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor,
          borderColor,
          borderWidth,
        },
      ]}
    >
      {showImage ? (
        <Image
          source={{ uri: trimmedUrl }}
          style={styles.image}
          resizeMode="cover"
          onError={() => setImageError(true)}
        />
      ) : (
        <Text style={[styles.initials, { color: textColor, fontSize }]}>
          {getInitials(name)}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  initials: {
    fontFamily: 'Nunito_700Bold',
    fontWeight: '700',
  },
});
