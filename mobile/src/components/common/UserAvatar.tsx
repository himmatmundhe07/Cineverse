import React, { useState } from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle, TextStyle } from 'react-native';
import { Image, ImageStyle } from 'expo-image';

const AVATAR_PALETTE = [
  '#6366F1', // Indigo
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#3B82F6', // Blue
  '#10B981', // Emerald
  '#F59E0B', // Amber
  '#06B6D4', // Cyan
  '#14B8A6', // Teal
];

function getAvatarColor(str?: string | null): string {
  if (!str) return AVATAR_PALETTE[0];
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

interface UserAvatarProps {
  uri?: string | null;
  name?: string | null;
  username?: string | null;
  size?: number;
  style?: StyleProp<ViewStyle | ImageStyle> | any;
  textStyle?: StyleProp<TextStyle>;
}

export function UserAvatar({
  uri,
  name,
  username,
  size = 36,
  style,
  textStyle,
}: UserAvatarProps) {
  const [imageError, setImageError] = useState(false);

  const displayName = name || username || 'U';
  const firstLetter = displayName.trim().charAt(0).toUpperCase() || 'U';
  const bgColor = getAvatarColor(displayName);

  const isValidUri =
    uri &&
    typeof uri === 'string' &&
    uri.trim().length > 0 &&
    !uri.includes('dicebear') &&
    (uri.startsWith('http://') ||
      uri.startsWith('https://') ||
      uri.startsWith('data:image/') ||
      uri.startsWith('file://'));

  if (isValidUri && !imageError) {
    return (
      <Image
        source={{ uri }}
        style={[
          styles.image,
          { width: size, height: size, borderRadius: size / 2 },
          style as any,
        ]}
        contentFit="cover"
        cachePolicy="memory-disk"
        transition={150}
        onError={() => setImageError(true)}
      />
    );
  }

  return (
    <View
      style={[
        styles.fallback,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bgColor,
        },
        style,
      ]}
    >
      <Text
        style={[
          styles.initialText,
          { fontSize: Math.max(11, Math.round(size * 0.42)) },
          textStyle,
        ]}
      >
        {firstLetter}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  image: {
    backgroundColor: '#1C192E',
  },
  fallback: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  initialText: {
    color: '#FFFFFF',
    fontWeight: '800',
    textAlign: 'center',
  },
});
