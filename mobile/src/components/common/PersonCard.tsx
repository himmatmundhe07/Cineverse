import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { getTmdbImageUrl } from '../../utils/tmdbImages';
import { DEVICE_PROFILE } from '../../utils/deviceTier';

export interface PersonCardData {
  id: number;
  tmdbId?: number;
  name: string;
  profilePath?: string | null;
  knownForDepartment?: string;
  knownFor?: string;
  subtitle?: string; // character or job when used in Media Detail
}

interface PersonCardProps {
  person: PersonCardData;
  variant?: 'row' | 'avatar';
  onPress: (personId: number) => void;
}

export const PersonCard = React.memo<PersonCardProps>(
  ({ person, variant = 'row', onPress }) => {
    const personId = person.tmdbId || person.id;
    const photoUrl = getTmdbImageUrl(person.profilePath, 'w185');

    if (variant === 'avatar') {
      return (
        <TouchableOpacity
          style={styles.avatarCard}
          onPress={() => personId && onPress(personId)}
          activeOpacity={0.75}
          disabled={!personId}
        >
          {photoUrl ? (
            <Image
              source={{ uri: photoUrl }}
              style={styles.circleAvatar}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={DEVICE_PROFILE.imageTransitionMs}
            />
          ) : (
            <View style={[styles.circleAvatar, styles.avatarPlaceholder]}>
              <Ionicons name="person-outline" size={30} color="#8E8A9F" />
            </View>
          )}
          <Text style={styles.avatarName} numberOfLines={1}>
            {person.name}
          </Text>
          {person.subtitle ? (
            <Text style={styles.avatarSubtitle} numberOfLines={1}>
              {person.subtitle}
            </Text>
          ) : null}
        </TouchableOpacity>
      );
    }

    return (
      <TouchableOpacity
        style={styles.rowCard}
        onPress={() => personId && onPress(personId)}
        activeOpacity={0.75}
        disabled={!personId}
      >
        {photoUrl ? (
          <Image
            source={{ uri: photoUrl }}
            style={styles.rowAvatar}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={DEVICE_PROFILE.imageTransitionMs}
          />
        ) : (
          <View style={[styles.rowAvatar, styles.avatarPlaceholder]}>
            <Ionicons name="person" size={24} color="#8E8A9F" />
          </View>
        )}

        <View style={styles.rowDetails}>
          <Text style={styles.rowName} numberOfLines={1}>
            {person.name}
          </Text>
          <View style={styles.deptBadgeRow}>
            <View style={styles.deptBadge}>
              <Text style={styles.deptBadgeText}>
                {person.knownForDepartment || 'Cast & Crew'}
              </Text>
            </View>
          </View>
          {person.knownFor ? (
            <Text style={styles.knownForText} numberOfLines={1}>
              Known for: {person.knownFor}
            </Text>
          ) : null}
        </View>

        <Ionicons name="chevron-forward" size={18} color="#6B7280" />
      </TouchableOpacity>
    );
  }
);

const styles = StyleSheet.create({
  // ── Horizontal Carousel Avatar Card (Movie / TV Detail) ──
  avatarCard: {
    width: 92,
    alignItems: 'center',
  },
  circleAvatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#1C192E',
  },
  avatarPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1C192E',
  },
  avatarName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
    marginTop: 8,
    width: 92,
  },
  avatarSubtitle: {
    fontSize: 11,
    color: '#9CA3AF',
    textAlign: 'center',
    marginTop: 2,
    width: 92,
  },

  // ── Search Result Row Card ──
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#13131A',
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1F1F29',
  },
  rowAvatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#1E1E2A',
  },
  rowDetails: {
    flex: 1,
    marginLeft: 14,
    marginRight: 8,
  },
  rowName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  deptBadgeRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  deptBadge: {
    backgroundColor: 'rgba(168, 85, 247, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.35)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  deptBadgeText: {
    color: '#C4B5FD',
    fontSize: 11,
    fontWeight: '700',
  },
  knownForText: {
    color: '#9CA3AF',
    fontSize: 12,
    marginTop: 5,
  },
});
