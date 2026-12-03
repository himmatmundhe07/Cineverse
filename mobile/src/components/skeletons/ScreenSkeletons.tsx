import React, { useEffect, useRef } from 'react';
import {
  View,
  ScrollView,
  Animated,
  StyleSheet,
  Dimensions,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const SKEL_SURFACE = '#14141C';
const SKEL_BORDER = '#1C1C26';

// Geometry matching calendar.tsx & collection/[id].tsx 2-column grids
const CALENDAR_CARD_WIDTH = (SCREEN_WIDTH - 48 - 34 - 12) / 2;
const COLLECTION_CARD_WIDTH = (SCREEN_WIDTH - 44) / 2;

/**
 * Single shared opacity pulse loop (0.45 -> 1.0) using native driver.
 * One Animated.View wraps each screen skeleton so low-end devices animate
 * only a single native layer at 60fps.
 */
function useSkeletonPulse() {
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 850,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 850,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return opacity;
}

function SkelBox({ style }: { style?: ViewStyle }) {
  return <View style={[styles.box, style]} />;
}

// ── 1. Media Detail Skeleton (mobile/app/media/[id].tsx) ──────────────────
export function MediaDetailSkeleton() {
  const opacity = useSkeletonPulse();

  return (
    <ScrollView
      style={[styles.screenFill, { backgroundColor: '#07050E' }]}
      contentContainerStyle={{ paddingBottom: 40 }}
      showsVerticalScrollIndicator={false}
      scrollEnabled={false}
    >
      <Animated.View style={{ opacity }}>
        {/* Backdrop banner */}
        <View style={styles.mediaBackdropWrap}>
          <View style={styles.mediaBackdropFill} />
          <LinearGradient
            colors={['transparent', 'rgba(7, 5, 14, 0.7)', '#07050E']}
            style={styles.mediaBackdropGrad}
            locations={[0, 0.65, 1]}
          />
          <SkelBox style={styles.mediaTrailerPill} />
        </View>

        {/* Poster + Title + 2x2 Info Grid */}
        <View style={styles.mediaHeaderRow}>
          <SkelBox style={styles.mediaPoster} />
          <View style={styles.mediaTitleCol}>
            <SkelBox style={{ width: 120, height: 12, borderRadius: 6 }} />
            <SkelBox style={{ width: '88%', height: 22, borderRadius: 7, marginTop: 4, marginBottom: 8 }} />
            <View style={styles.media2x2}>
              {[0, 1, 2, 3].map((idx) => (
                <View key={idx} style={styles.media2x2Item}>
                  <SkelBox style={{ width: 48, height: 10, borderRadius: 4, marginBottom: 4 }} />
                  <SkelBox style={{ width: 72, height: 13, borderRadius: 5 }} />
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Action Buttons Row */}
        <View style={styles.mediaActions}>
          <SkelBox style={styles.mediaPrimaryBtn} />
          <View style={styles.mediaSubBtns}>
            <SkelBox style={styles.mediaHalfBtn} />
            <SkelBox style={styles.mediaHalfBtn} />
          </View>
        </View>

        {/* Synopsis 3-Line Block */}
        <View style={styles.mediaSection}>
          <SkelBox style={{ width: 92, height: 18, borderRadius: 6, marginBottom: 12 }} />
          <SkelBox style={{ width: '100%', height: 13, borderRadius: 5, marginBottom: 7 }} />
          <SkelBox style={{ width: '94%', height: 13, borderRadius: 5, marginBottom: 7 }} />
          <SkelBox style={{ width: '68%', height: 13, borderRadius: 5 }} />
        </View>

        {/* Cast Circular Avatars */}
        <View style={styles.mediaSection}>
          <SkelBox style={{ width: 64, height: 18, borderRadius: 6, marginBottom: 14 }} />
          <View style={styles.castRow}>
            {[0, 1, 2, 3].map((idx) => (
              <View key={idx} style={styles.castItem}>
                <SkelBox style={styles.castCircle} />
                <SkelBox style={{ width: 72, height: 12, borderRadius: 5 }} />
                <SkelBox style={{ width: 52, height: 10, borderRadius: 4 }} />
              </View>
            ))}
          </View>
        </View>

        {/* 2 Review Card Blocks */}
        <View style={[styles.mediaSection, { gap: 14 }]}>
          <SkelBox style={{ width: 118, height: 18, borderRadius: 6 }} />
          {[0, 1].map((idx) => (
            <View key={idx} style={styles.mediaReviewCard}>
              <View style={styles.rowBetween}>
                <View style={styles.rowCenterGap10}>
                  <SkelBox style={styles.circle36} />
                  <View style={{ gap: 5 }}>
                    <SkelBox style={{ width: 96, height: 13, borderRadius: 5 }} />
                    <SkelBox style={{ width: 56, height: 10, borderRadius: 4 }} />
                  </View>
                </View>
                <SkelBox style={{ width: 72, height: 22, borderRadius: 12 }} />
              </View>
              <SkelBox style={{ width: '96%', height: 13, borderRadius: 5, marginTop: 12 }} />
              <SkelBox style={{ width: '74%', height: 13, borderRadius: 5, marginTop: 6 }} />
            </View>
          ))}
        </View>
      </Animated.View>
    </ScrollView>
  );
}

// ── 2. Calendar Tab Skeleton (mobile/app/(tabs)/calendar.tsx) ─────────────
export function CalendarSkeleton() {
  const opacity = useSkeletonPulse();

  return (
    <ScrollView
      style={styles.screenFill}
      contentContainerStyle={styles.calendarList}
      showsVerticalScrollIndicator={false}
      scrollEnabled={false}
    >
      <Animated.View style={{ opacity }}>
        {[0, 1].map((groupIdx) => (
          <View key={groupIdx} style={styles.calendarGroup}>
            {/* Left Date Badge Column */}
            <View style={styles.calendarDateCol}>
              <SkelBox style={{ width: 28, height: 10, borderRadius: 4 }} />
              <SkelBox style={{ width: 32, height: 22, borderRadius: 6, marginVertical: 4 }} />
              <SkelBox style={{ width: 28, height: 10, borderRadius: 4 }} />
            </View>

            {/* Right 2-Column 2:3 Poster Grid */}
            <View style={styles.calendarGridCol}>
              {[0, 1].map((cardIdx) => (
                <View key={cardIdx} style={{ width: CALENDAR_CARD_WIDTH }}>
                  <SkelBox style={styles.calendarPoster} />
                  <SkelBox style={{ width: '82%', height: 13, borderRadius: 5, marginTop: 7 }} />
                  <SkelBox style={{ width: '58%', height: 11, borderRadius: 4, marginTop: 5 }} />
                </View>
              ))}
            </View>
          </View>
        ))}
      </Animated.View>
    </ScrollView>
  );
}

// ── 3. Library Tab Skeleton (mobile/app/(tabs)/library.tsx) ───────────────
export function LibrarySkeleton({
  section,
}: {
  section: 'collections' | 'watch_later' | 'watch_history';
}) {
  const opacity = useSkeletonPulse();

  return (
    <ScrollView
      style={styles.screenFill}
      contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
      scrollEnabled={false}
    >
      <Animated.View style={{ opacity }}>
        {section === 'collections' ? (
          <View style={{ gap: 16 }}>
            {[0, 1].map((idx) => (
              <View key={idx} style={styles.libCollectionCard}>
                <View style={styles.libCollectionCover} />
                <View style={{ padding: 12, gap: 8 }}>
                  <SkelBox style={{ width: '68%', height: 15, borderRadius: 6 }} />
                  <SkelBox style={{ width: '48%', height: 12, borderRadius: 5 }} />
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {section === 'watch_history' ? (
              <SkelBox style={{ width: 112, height: 14, borderRadius: 5, marginBottom: 2 }} />
            ) : null}
            {[0, 1, 2, 3, 4].map((idx) => (
              <View key={idx} style={styles.libListRow}>
                <SkelBox style={styles.libRowPoster} />
                <View style={styles.libRowInfo}>
                  <SkelBox style={{ width: '74%', height: 14, borderRadius: 5 }} />
                  <SkelBox style={{ width: '46%', height: 11, borderRadius: 4 }} />
                  <SkelBox style={{ width: '34%', height: 11, borderRadius: 4 }} />
                </View>
                {section === 'watch_later' ? (
                  <SkelBox style={{ width: 32, height: 32, borderRadius: 999 }} />
                ) : (
                  <SkelBox style={{ width: 64, height: 22, borderRadius: 8 }} />
                )}
              </View>
            ))}
          </View>
        )}
      </Animated.View>
    </ScrollView>
  );
}

// ── 4. Profile Skeleton (MyProfileView & user/[id].tsx) ───────────────────
export function ProfileSkeleton({ variant = 'self' }: { variant?: 'self' | 'public' }) {
  const opacity = useSkeletonPulse();
  const isSelf = variant === 'self';

  return (
    <ScrollView
      style={styles.screenFill}
      contentContainerStyle={{ paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
      scrollEnabled={false}
    >
      <Animated.View style={{ opacity }}>
        <View style={{ padding: 16 }}>
          {/* Circular Avatar + 3-Column Stats Row */}
          <View style={styles.profileAvatarRow}>
            <SkelBox style={isSelf ? styles.profileAvatar86 : styles.profileAvatar80} />
            <View style={styles.profileStatsBox}>
              {[0, 1, 2].map((idx) => (
                <View key={idx} style={{ alignItems: 'center', flex: 1, gap: 6 }}>
                  <SkelBox style={{ width: 30, height: 18, borderRadius: 6 }} />
                  <SkelBox style={{ width: 54, height: 11, borderRadius: 4 }} />
                </View>
              ))}
            </View>
          </View>

          {/* Name, @username & Bio */}
          <SkelBox style={{ width: 168, height: 22, borderRadius: 7, marginTop: 14 }} />
          <SkelBox style={{ width: 108, height: 18, borderRadius: 10, marginTop: 8 }} />
          <SkelBox style={{ width: '90%', height: 13, borderRadius: 5, marginTop: 12 }} />
          <SkelBox style={{ width: '64%', height: 13, borderRadius: 5, marginTop: 6 }} />

          {/* Action Buttons */}
          {isSelf ? (
            <View style={styles.profileActionsRow}>
              <SkelBox style={{ flex: 1.2, height: 44, borderRadius: 12 }} />
              <SkelBox style={{ flex: 1, height: 44, borderRadius: 12 }} />
            </View>
          ) : (
            <SkelBox style={{ width: '100%', height: 42, borderRadius: 12, marginTop: 14 }} />
          )}

          {/* Reviews Section Header */}
          <SkelBox style={{ width: 118, height: 18, borderRadius: 6, marginTop: 24, marginBottom: 14 }} />

          {/* 2 Review Row Cards */}
          <View style={{ gap: 12 }}>
            {[0, 1].map((idx) => (
              <View key={idx} style={styles.profileReviewCard}>
                <SkelBox style={styles.profileReviewPoster} />
                <View style={{ flex: 1, gap: 8, justifyContent: 'center' }}>
                  <SkelBox style={{ width: '72%', height: 15, borderRadius: 5 }} />
                  <SkelBox style={{ width: 78, height: 20, borderRadius: 6 }} />
                  <SkelBox style={{ width: '88%', height: 12, borderRadius: 4 }} />
                </View>
              </View>
            ))}
          </View>
        </View>
      </Animated.View>
    </ScrollView>
  );
}

// ── 5. Person Detail Skeleton (mobile/app/person/[id].tsx) ────────────────
export function PersonDetailSkeleton() {
  const opacity = useSkeletonPulse();

  return (
    <ScrollView
      style={styles.screenFill}
      contentContainerStyle={{ paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
      scrollEnabled={false}
    >
      <Animated.View style={{ opacity }}>
        {/* Hero */}
        <View style={styles.personHeroRow}>
          <SkelBox style={styles.personPhoto} />
          <View style={styles.personInfoCol}>
            <SkelBox style={{ width: '82%', height: 22, borderRadius: 7 }} />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <SkelBox style={{ width: 74, height: 22, borderRadius: 6 }} />
              <SkelBox style={{ width: 52, height: 22, borderRadius: 6 }} />
            </View>
            <SkelBox style={{ width: '88%', height: 12, borderRadius: 4, marginTop: 14 }} />
            <SkelBox style={{ width: '70%', height: 12, borderRadius: 4, marginTop: 7 }} />
          </View>
        </View>

        {/* Biography Lines */}
        <View style={styles.personSection}>
          <SkelBox style={{ width: 96, height: 17, borderRadius: 6, marginBottom: 10 }} />
          <SkelBox style={{ width: '100%', height: 13, borderRadius: 5, marginBottom: 7 }} />
          <SkelBox style={{ width: '95%', height: 13, borderRadius: 5, marginBottom: 7 }} />
          <SkelBox style={{ width: '72%', height: 13, borderRadius: 5 }} />
        </View>

        {/* Known For 2:3 Poster Row */}
        <View style={styles.personSection}>
          <SkelBox style={{ width: 96, height: 17, borderRadius: 6, marginBottom: 12 }} />
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {[0, 1, 2].map((idx) => (
              <View key={idx} style={{ width: 116 }}>
                <SkelBox style={styles.knownForPoster} />
                <SkelBox style={{ width: '86%', height: 12, borderRadius: 5, marginTop: 7 }} />
                <SkelBox style={{ width: '58%', height: 10, borderRadius: 4, marginTop: 4 }} />
              </View>
            ))}
          </View>
        </View>

        {/* 3 Filmography List Rows */}
        <View style={[styles.personSection, { gap: 10 }]}>
          <SkelBox style={{ width: 130, height: 17, borderRadius: 6, marginBottom: 4 }} />
          {[0, 1, 2].map((idx) => (
            <View key={idx} style={styles.filmRowCard}>
              <SkelBox style={styles.filmPoster} />
              <View style={{ flex: 1, gap: 7 }}>
                <SkelBox style={{ width: '74%', height: 14, borderRadius: 5 }} />
                <SkelBox style={{ width: '48%', height: 11, borderRadius: 4 }} />
              </View>
            </View>
          ))}
        </View>
      </Animated.View>
    </ScrollView>
  );
}

// ── 6. Collection Detail Skeleton (mobile/app/collection/[id].tsx) ────────
export function CollectionDetailSkeleton() {
  const opacity = useSkeletonPulse();

  return (
    <ScrollView
      style={styles.screenFill}
      contentContainerStyle={{ paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
      scrollEnabled={false}
    >
      <Animated.View style={{ opacity }}>
        <View style={{ padding: 16 }}>
          {/* Cover Banner */}
          <SkelBox style={styles.colCoverBanner} />

          {/* Title & Visibility Pill */}
          <View style={styles.rowBetween}>
            <SkelBox style={{ width: '66%', height: 22, borderRadius: 7 }} />
            <SkelBox style={{ width: 68, height: 24, borderRadius: 10 }} />
          </View>

          {/* Description */}
          <SkelBox style={{ width: '92%', height: 13, borderRadius: 5, marginTop: 10 }} />
          <SkelBox style={{ width: '62%', height: 13, borderRadius: 5, marginTop: 6 }} />

          {/* Creator Bar */}
          <View style={styles.colCreatorBar}>
            <View style={styles.rowCenterGap10}>
              <SkelBox style={{ width: 32, height: 32, borderRadius: 999 }} />
              <View style={{ gap: 5 }}>
                <SkelBox style={{ width: 104, height: 13, borderRadius: 5 }} />
                <SkelBox style={{ width: 140, height: 11, borderRadius: 4 }} />
              </View>
            </View>
            <SkelBox style={{ width: 74, height: 32, borderRadius: 18 }} />
          </View>
        </View>

        {/* 2-Column 2:3 Poster Grid */}
        <View style={styles.colGridWrap}>
          {[0, 1].map((rowIdx) => (
            <View key={rowIdx} style={styles.colGridRow}>
              {[0, 1].map((colIdx) => (
                <View key={colIdx} style={{ width: COLLECTION_CARD_WIDTH }}>
                  <SkelBox style={styles.colGridPoster} />
                  <SkelBox style={{ width: '78%', height: 13, borderRadius: 5, marginTop: 7 }} />
                  <SkelBox style={{ width: '42%', height: 11, borderRadius: 4, marginTop: 4 }} />
                </View>
              ))}
            </View>
          ))}
        </View>
      </Animated.View>
    </ScrollView>
  );
}

// ── 7. Notifications Skeleton (mobile/app/notifications.tsx) ──────────────
export function NotificationsSkeleton() {
  const opacity = useSkeletonPulse();

  return (
    <ScrollView
      style={styles.screenFill}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
      scrollEnabled={false}
    >
      <Animated.View style={{ opacity }}>
        <SkelBox style={{ width: 64, height: 13, borderRadius: 5, marginBottom: 10, marginLeft: 4 }} />

        <View style={{ gap: 8 }}>
          {[0, 1, 2, 3].map((idx) => (
            <View key={idx} style={styles.notifCard}>
              <SkelBox style={idx % 2 === 0 ? styles.notifAvatar : styles.notifPoster} />
              <View style={{ flex: 1, gap: 7 }}>
                <SkelBox style={{ width: '82%', height: 14, borderRadius: 5 }} />
                <SkelBox style={{ width: '92%', height: 12, borderRadius: 4 }} />
                <SkelBox style={{ width: 52, height: 10, borderRadius: 4 }} />
              </View>
            </View>
          ))}
        </View>
      </Animated.View>
    </ScrollView>
  );
}

// ── 8. Review Detail Skeleton (mobile/app/review/[id].tsx) ────────────────
export function ReviewDetailSkeleton() {
  const opacity = useSkeletonPulse();

  return (
    <ScrollView
      style={styles.screenFill}
      contentContainerStyle={{ padding: 16 }}
      showsVerticalScrollIndicator={false}
      scrollEnabled={false}
    >
      <Animated.View style={{ opacity }}>
        <View style={styles.revMovieHeaderCard}>
          <SkelBox style={styles.revMoviePoster} />
          <View style={{ flex: 1, gap: 7 }}>
            <SkelBox style={{ width: '74%', height: 16, borderRadius: 5 }} />
            <SkelBox style={{ width: 58, height: 14, borderRadius: 5 }} />
          </View>
        </View>

        <View style={[styles.rowCenterGap10, { marginBottom: 14 }]}>
          <SkelBox style={{ width: 40, height: 40, borderRadius: 999 }} />
          <View style={{ gap: 5 }}>
            <SkelBox style={{ width: 112, height: 14, borderRadius: 5 }} />
            <SkelBox style={{ width: 78, height: 11, borderRadius: 4 }} />
          </View>
        </View>

        <SkelBox style={{ width: '100%', height: 14, borderRadius: 5, marginBottom: 7 }} />
        <SkelBox style={{ width: '92%', height: 14, borderRadius: 5, marginBottom: 7 }} />
        <SkelBox style={{ width: '64%', height: 14, borderRadius: 5, marginBottom: 18 }} />

        <View style={styles.revStatsBar}>
          <SkelBox style={{ width: 88, height: 30, borderRadius: 20 }} />
          <SkelBox style={{ width: 96, height: 16, borderRadius: 5 }} />
        </View>

        <SkelBox style={{ width: 88, height: 13, borderRadius: 5, marginBottom: 12 }} />
        {[0, 1].map((idx) => (
          <View key={idx} style={styles.revCommentCard}>
            <View style={styles.rowBetween}>
              <SkelBox style={{ width: 96, height: 13, borderRadius: 5 }} />
              <SkelBox style={{ width: 58, height: 10, borderRadius: 4 }} />
            </View>
            <SkelBox style={{ width: '88%', height: 12, borderRadius: 4, marginTop: 8 }} />
          </View>
        ))}
      </Animated.View>
    </ScrollView>
  );
}

// ── 9. Notification Settings Skeleton (notification-settings.tsx) ─────────
export function NotificationSettingsSkeleton() {
  const opacity = useSkeletonPulse();

  return (
    <ScrollView
      style={styles.screenFill}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16 }}
      showsVerticalScrollIndicator={false}
      scrollEnabled={false}
    >
      <Animated.View style={{ opacity }}>
        <SkelBox style={{ width: 86, height: 12, borderRadius: 4, marginBottom: 10, marginLeft: 4 }} />
        {[0, 1].map((idx) => (
          <View key={idx} style={styles.prefCardSkel}>
            <SkelBox style={{ width: 44, height: 44, borderRadius: 999 }} />
            <View style={{ flex: 1, gap: 6 }}>
              <SkelBox style={{ width: '64%', height: 15, borderRadius: 5 }} />
              <SkelBox style={{ width: '92%', height: 11, borderRadius: 4 }} />
            </View>
            <SkelBox style={{ width: 46, height: 26, borderRadius: 13 }} />
          </View>
        ))}

        <SkelBox style={{ width: 116, height: 12, borderRadius: 4, marginTop: 22, marginBottom: 10, marginLeft: 4 }} />
        <View style={styles.prefCardSkel}>
          <SkelBox style={{ width: 44, height: 44, borderRadius: 999 }} />
          <View style={{ flex: 1, gap: 6 }}>
            <SkelBox style={{ width: '70%', height: 15, borderRadius: 5 }} />
            <SkelBox style={{ width: '88%', height: 11, borderRadius: 4 }} />
          </View>
          <SkelBox style={{ width: 46, height: 26, borderRadius: 13 }} />
        </View>
      </Animated.View>
    </ScrollView>
  );
}

// ── 10. Contributions View Skeleton (ContributionsView.tsx) ───────────────
export function ContributionsSkeleton() {
  const opacity = useSkeletonPulse();

  return (
    <ScrollView
      style={styles.screenFill}
      contentContainerStyle={{ padding: 16, gap: 12 }}
      showsVerticalScrollIndicator={false}
      scrollEnabled={false}
    >
      <Animated.View style={{ opacity, gap: 12 }}>
        {[0, 1, 2].map((idx) => (
          <View key={idx} style={styles.contribCardSkel}>
            <View style={styles.rowBetween}>
              <SkelBox style={{ width: 124, height: 22, borderRadius: 6 }} />
              <SkelBox style={{ width: 68, height: 22, borderRadius: 6 }} />
            </View>
            <SkelBox style={{ width: '68%', height: 16, borderRadius: 5, marginTop: 10 }} />
            <SkelBox style={{ width: '94%', height: 12, borderRadius: 4, marginTop: 8 }} />
            <SkelBox style={{ width: '72%', height: 12, borderRadius: 4, marginTop: 5 }} />
            <SkelBox style={{ width: 118, height: 11, borderRadius: 4, marginTop: 12 }} />
          </View>
        ))}
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screenFill: {
    flex: 1,
  },
  box: {
    backgroundColor: SKEL_SURFACE,
    borderWidth: 1,
    borderColor: SKEL_BORDER,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowCenterGap10: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  circle36: {
    width: 36,
    height: 36,
    borderRadius: 999,
  },

  // 1. Media Detail
  mediaBackdropWrap: {
    width: SCREEN_WIDTH,
    height: 280,
    position: 'relative',
  },
  mediaBackdropFill: {
    width: '100%',
    height: '100%',
    backgroundColor: SKEL_SURFACE,
  },
  mediaBackdropGrad: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 160,
  },
  mediaTrailerPill: {
    position: 'absolute',
    bottom: 20,
    right: 16,
    width: 88,
    height: 32,
    borderRadius: 20,
  },
  mediaHeaderRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: 12,
    gap: 14,
    alignItems: 'flex-start',
  },
  mediaPoster: {
    width: 105,
    height: 155,
    borderRadius: 12,
  },
  mediaTitleCol: {
    flex: 1,
    gap: 4,
  },
  media2x2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 10,
  },
  media2x2Item: {
    width: '50%',
  },
  mediaActions: {
    paddingHorizontal: 16,
    marginTop: 22,
    gap: 10,
  },
  mediaPrimaryBtn: {
    width: '100%',
    height: 46,
    borderRadius: 24,
  },
  mediaSubBtns: {
    flexDirection: 'row',
    gap: 10,
  },
  mediaHalfBtn: {
    flex: 1,
    height: 44,
    borderRadius: 20,
  },
  mediaSection: {
    paddingHorizontal: 16,
    marginTop: 26,
  },
  castRow: {
    flexDirection: 'row',
    gap: 16,
  },
  castItem: {
    width: 92,
    alignItems: 'center',
    gap: 6,
  },
  castCircle: {
    width: 84,
    height: 84,
    borderRadius: 999,
  },
  mediaReviewCard: {
    backgroundColor: '#0F0D1B',
    borderWidth: 1,
    borderColor: SKEL_BORDER,
    borderRadius: 14,
    padding: 14,
  },

  // 2. Calendar
  calendarList: {
    paddingVertical: 14,
    paddingHorizontal: 12,
  },
  calendarGroup: {
    flexDirection: 'row',
    marginBottom: 24,
  },
  calendarDateCol: {
    width: 48,
    alignItems: 'center',
    paddingTop: 4,
  },
  calendarGridCol: {
    flex: 1,
    marginLeft: 10,
    flexDirection: 'row',
    gap: 12,
  },
  calendarPoster: {
    width: CALENDAR_CARD_WIDTH,
    aspectRatio: 2 / 3,
    borderRadius: 14,
  },

  // 3. Library
  libCollectionCard: {
    backgroundColor: '#0F0D1B',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: SKEL_BORDER,
  },
  libCollectionCover: {
    width: '100%',
    height: 180,
    backgroundColor: SKEL_SURFACE,
  },
  libListRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#110F1F',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: SKEL_BORDER,
    paddingRight: 10,
  },
  libRowPoster: {
    width: 68,
    height: 96,
    borderRadius: 0,
  },
  libRowInfo: {
    flex: 1,
    paddingLeft: 12,
    gap: 7,
  },

  // 4. Profile
  profileAvatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  profileAvatar86: {
    width: 86,
    height: 86,
    borderRadius: 999,
  },
  profileAvatar80: {
    width: 80,
    height: 80,
    borderRadius: 999,
  },
  profileStatsBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SKEL_SURFACE,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: SKEL_BORDER,
    paddingVertical: 14,
    paddingHorizontal: 8,
  },
  profileActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  profileReviewCard: {
    flexDirection: 'row',
    backgroundColor: '#13131A',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: SKEL_BORDER,
    gap: 12,
  },
  profileReviewPoster: {
    width: 60,
    height: 85,
    borderRadius: 8,
  },

  // 5. Person Detail
  personHeroRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 20,
    gap: 16,
  },
  personPhoto: {
    width: 118,
    height: 164,
    borderRadius: 14,
  },
  personInfoCol: {
    flex: 1,
    justifyContent: 'center',
  },
  personSection: {
    paddingHorizontal: 16,
    marginTop: 18,
  },
  knownForPoster: {
    width: 116,
    height: 172,
    borderRadius: 12,
  },
  filmRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#13131A',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: SKEL_BORDER,
    gap: 12,
  },
  filmPoster: {
    width: 56,
    height: 84,
    borderRadius: 8,
  },

  // 6. Collection Detail
  colCoverBanner: {
    width: '100%',
    height: 180,
    borderRadius: 14,
    marginBottom: 14,
  },
  colCreatorBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#1C1A29',
  },
  colGridWrap: {
    paddingHorizontal: 16,
    gap: 14,
  },
  colGridRow: {
    flexDirection: 'row',
    gap: 12,
  },
  colGridPoster: {
    width: COLLECTION_CARD_WIDTH,
    height: COLLECTION_CARD_WIDTH * 1.48,
    borderRadius: 12,
  },

  // 7. Notifications
  notifCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#0F0C1B',
    borderWidth: 1,
    borderColor: SKEL_BORDER,
    borderRadius: 14,
    padding: 12,
    gap: 12,
  },
  notifAvatar: {
    width: 46,
    height: 46,
    borderRadius: 999,
  },
  notifPoster: {
    width: 42,
    height: 60,
    borderRadius: 6,
  },

  // 8. Review Detail
  revMovieHeaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F0C1B',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: SKEL_BORDER,
    marginBottom: 16,
    gap: 12,
  },
  revMoviePoster: {
    width: 44,
    height: 64,
    borderRadius: 6,
  },
  revStatsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#1A1627',
    marginBottom: 16,
  },
  revCommentCard: {
    backgroundColor: '#0F0C1B',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: SKEL_BORDER,
    marginBottom: 8,
  },

  // 9. Notification Settings
  prefCardSkel: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F0C1B',
    borderWidth: 1,
    borderColor: SKEL_BORDER,
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    gap: 14,
  },

  // 10. Contributions
  contribCardSkel: {
    backgroundColor: '#13131A',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: SKEL_BORDER,
  },
});
