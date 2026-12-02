import React, { useEffect, useRef } from 'react';
import {
  View,
  Animated,
  StyleSheet,
  useWindowDimensions,
  ViewStyle,
} from 'react-native';

function usePulseOpacity() {
  const opacity = useRef(new Animated.Value(0.38)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.78,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.38,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [opacity]);

  return opacity;
}

function SkeletonBlock({
  opacity,
  style,
}: {
  opacity: Animated.Value;
  style?: ViewStyle;
}) {
  return <Animated.View style={[styles.skeletonBase, style, { opacity }]} />;
}

// ── 1. 2-Column Poster Explore Grid Skeleton ────────────────────────────
export function ExploreGridSkeleton() {
  const opacity = usePulseOpacity();
  const { width } = useWindowDimensions();
  const cardWidth = Math.floor((width - 28 - 12) / 2);

  return (
    <View style={styles.gridWrap}>
      {[0, 1, 2].map((rowIdx) => (
        <View key={rowIdx} style={styles.gridRow}>
          {[0, 1].map((colIdx) => (
            <View key={colIdx} style={[styles.gridCard, { width: cardWidth }]}>
              <SkeletonBlock opacity={opacity} style={styles.posterSkeleton} />
              <SkeletonBlock opacity={opacity} style={styles.titleLineSkeleton} />
              <SkeletonBlock opacity={opacity} style={styles.metaLineSkeleton} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

// ── 2. Franchise 16:9 Backdrop Skeleton ─────────────────────────────────
export function FranchiseSkeleton() {
  const opacity = usePulseOpacity();

  return (
    <View style={styles.franchiseWrap}>
      {[0, 1, 2].map((idx) => (
        <View key={idx} style={styles.franchiseCard}>
          <SkeletonBlock opacity={opacity} style={styles.franchiseBackdrop} />
          <SkeletonBlock opacity={opacity} style={styles.franchiseTitleLine} />
        </View>
      ))}
    </View>
  );
}

// ── 3. Discovery Feed Skeleton (Following Activity / Monthly Ranking / Top 100) ──
export function FeedListSkeleton({ ranked = false }: { ranked?: boolean }) {
  const opacity = usePulseOpacity();

  return (
    <View style={styles.feedWrap}>
      {[0, 1, 2, 3, 4].map((idx) => (
        <View key={idx} style={styles.feedCard}>
          {ranked ? (
            <SkeletonBlock opacity={opacity} style={styles.rankBadgeSkeleton} />
          ) : null}
          <SkeletonBlock opacity={opacity} style={styles.feedPosterSkeleton} />
          <View style={styles.feedLines}>
            <SkeletonBlock opacity={opacity} style={styles.feedLineWide} />
            <SkeletonBlock opacity={opacity} style={styles.feedLineMid} />
            <SkeletonBlock opacity={opacity} style={styles.feedLineShort} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  skeletonBase: {
    backgroundColor: '#1B1B25',
  },
  // Explore Grid
  gridWrap: {
    paddingHorizontal: 14,
    paddingTop: 4,
  },
  gridRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  gridCard: {
    overflow: 'hidden',
  },
  posterSkeleton: {
    width: '100%',
    aspectRatio: 2 / 3,
    borderRadius: 12,
  },
  titleLineSkeleton: {
    width: '82%',
    height: 14,
    borderRadius: 6,
    marginTop: 9,
  },
  metaLineSkeleton: {
    width: '54%',
    height: 11,
    borderRadius: 5,
    marginTop: 6,
  },
  // Franchise
  franchiseWrap: {
    paddingHorizontal: 16,
    paddingTop: 6,
    gap: 18,
  },
  franchiseCard: {
    gap: 9,
  },
  franchiseBackdrop: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 14,
  },
  franchiseTitleLine: {
    width: '65%',
    height: 15,
    borderRadius: 6,
  },
  // Feed List
  feedWrap: {
    padding: 16,
    gap: 12,
  },
  feedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121219',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1D1D27',
    gap: 12,
  },
  rankBadgeSkeleton: {
    width: 30,
    height: 28,
    borderRadius: 8,
  },
  feedPosterSkeleton: {
    width: 58,
    height: 86,
    borderRadius: 8,
  },
  feedLines: {
    flex: 1,
    gap: 8,
  },
  feedLineWide: {
    width: '85%',
    height: 15,
    borderRadius: 6,
  },
  feedLineMid: {
    width: '62%',
    height: 12,
    borderRadius: 5,
  },
  feedLineShort: {
    width: '44%',
    height: 12,
    borderRadius: 5,
  },
});
