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
import { Layout } from '../../constants';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const BASE_COLOR = '#14141C';
const HIGHLIGHT_COLOR = '#1F1F2E';
const BORDER_COLOR = '#1C1C26';

// Dimensions aligned 1:1 with MostInterestedRail, TwoColumnGrid, and HorizontalPosterRail
const HYPE_CARD_WIDTH = 295;
const HYPE_POSTER_WIDTH = 54;
const HYPE_POSTER_HEIGHT = 78;

const GRID_GAP = 12;
const GRID_PADDING = Layout.screenPaddingH;
const GRID_CARD_WIDTH = Math.floor((SCREEN_WIDTH - GRID_PADDING * 2 - GRID_GAP) / 2);
const GRID_CARD_HEIGHT = Math.round(GRID_CARD_WIDTH / Layout.posterAspectRatio);

const RAIL_CARD_WIDTH = 120;
const RAIL_CARD_HEIGHT = Math.round(RAIL_CARD_WIDTH / Layout.posterAspectRatio);

function useShimmerAnim() {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: 0,
          duration: 900,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [anim]);

  return anim;
}

function ShimmerBox({
  anim,
  style,
}: {
  anim: Animated.Value;
  style?: ViewStyle;
}) {
  const highlightOpacity = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.18, 0.95],
  });

  const translateX = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [-18, 18],
  });

  return (
    <View style={[styles.skeletonBase, style]}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.skeletonHighlight,
          {
            opacity: highlightOpacity,
            transform: [{ translateX }],
          },
        ]}
      />
    </View>
  );
}

// ── 1. Most Interested Skeleton (3 horizontal ranked rows) ──────────────
export function MostInterestedSkeleton({
  hideHeader = false,
}: {
  hideHeader?: boolean;
}) {
  const anim = useShimmerAnim();

  return (
    <View style={styles.sectionContainer}>
      {!hideHeader ? (
        <View style={styles.sectionHeaderRow}>
          <View style={styles.headerLeftGroup}>
            <ShimmerBox anim={anim} style={styles.iconCircle} />
            <ShimmerBox anim={anim} style={styles.titleBarShort} />
          </View>
          <ShimmerBox anim={anim} style={styles.pillBar} />
        </View>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEnabled={false}
        contentContainerStyle={styles.hypeListContent}
      >
        {[0, 1, 2].map((idx) => (
          <View key={idx} style={styles.hypeCard}>
            <ShimmerBox anim={anim} style={styles.hypeRankBox} />
            <ShimmerBox anim={anim} style={styles.hypePosterBox} />
            <View style={styles.hypeMetaCol}>
              <ShimmerBox anim={anim} style={styles.hypeTitleLine} />
              <ShimmerBox anim={anim} style={styles.hypeSubLine} />
              <ShimmerBox anim={anim} style={styles.hypeChipLine} />
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

// ── 2. Two-Column Grid Skeleton (Talk of the Town / Editor's Pick) ──────
export function TwoColumnGridSkeleton() {
  const anim = useShimmerAnim();

  return (
    <View style={styles.sectionContainer}>
      <View style={styles.sectionHeaderRow}>
        <View style={styles.headerLeftGroup}>
          <ShimmerBox anim={anim} style={styles.iconCircle} />
          <ShimmerBox anim={anim} style={styles.titleBarMedium} />
        </View>
      </View>

      <View style={styles.gridWrap}>
        {[0, 1].map((rowIdx) => (
          <View key={rowIdx} style={styles.gridRow}>
            {[0, 1].map((colIdx) => (
              <View key={colIdx} style={{ width: GRID_CARD_WIDTH }}>
                <ShimmerBox anim={anim} style={styles.gridPosterBox} />
                <ShimmerBox anim={anim} style={styles.gridTitleLine} />
                <ShimmerBox anim={anim} style={styles.gridMetaLine} />
              </View>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

// ── 3. Horizontal Rail Skeleton (OTT Weekly Spotlights) ─────────────────
export function HorizontalRailSkeleton() {
  const anim = useShimmerAnim();

  return (
    <View style={styles.sectionContainer}>
      <View style={styles.sectionHeaderRow}>
        <View style={styles.headerLeftGroup}>
          <ShimmerBox anim={anim} style={styles.iconCircle} />
          <ShimmerBox anim={anim} style={styles.titleBarWide} />
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEnabled={false}
        contentContainerStyle={styles.railListContent}
      >
        {[0, 1, 2, 3].map((idx) => (
          <View key={idx} style={{ width: RAIL_CARD_WIDTH }}>
            <ShimmerBox anim={anim} style={styles.railPosterBox} />
            <ShimmerBox anim={anim} style={styles.railTitleLine} />
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

// ── 4. Full Dashboard Cold-Start Skeleton ───────────────────────────────
export function DashboardFullSkeleton() {
  return (
    <ScrollView
      style={styles.fullContainer}
      contentContainerStyle={styles.fullContent}
      showsVerticalScrollIndicator={false}
    >
      <LinearGradient
        colors={['#1E0F38', '#0E091B', 'transparent']}
        style={styles.ambientGlow}
        locations={[0, 0.45, 1]}
      />
      <MostInterestedSkeleton />
      <TwoColumnGridSkeleton />
      <TwoColumnGridSkeleton />
      <HorizontalRailSkeleton />
      <HorizontalRailSkeleton />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fullContainer: {
    flex: 1,
    backgroundColor: '#0B0B0F',
  },
  fullContent: {
    paddingTop: 16,
    paddingBottom: 48,
  },
  ambientGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 320,
    zIndex: 0,
  },
  skeletonBase: {
    backgroundColor: BASE_COLOR,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    overflow: 'hidden',
  },
  skeletonHighlight: {
    backgroundColor: HIGHLIGHT_COLOR,
  },
  sectionContainer: {
    marginBottom: 24,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Layout.screenPaddingH,
    marginBottom: 14,
  },
  headerLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconCircle: {
    width: 22,
    height: 22,
    borderRadius: 6,
  },
  titleBarShort: {
    width: 136,
    height: 18,
    borderRadius: 6,
  },
  titleBarMedium: {
    width: 168,
    height: 19,
    borderRadius: 6,
  },
  titleBarWide: {
    width: 195,
    height: 18,
    borderRadius: 6,
  },
  pillBar: {
    width: 78,
    height: 26,
    borderRadius: 13,
  },
  // Most Interested Row
  hypeListContent: {
    paddingHorizontal: Layout.screenPaddingH,
    gap: 12,
  },
  hypeCard: {
    width: HYPE_CARD_WIDTH,
    height: 104,
    backgroundColor: '#0F0F16',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  hypeRankBox: {
    width: 26,
    height: 36,
    borderRadius: 8,
  },
  hypePosterBox: {
    width: HYPE_POSTER_WIDTH,
    height: HYPE_POSTER_HEIGHT,
    borderRadius: 8,
  },
  hypeMetaCol: {
    flex: 1,
    gap: 8,
  },
  hypeTitleLine: {
    width: '82%',
    height: 15,
    borderRadius: 6,
  },
  hypeSubLine: {
    width: '58%',
    height: 12,
    borderRadius: 5,
  },
  hypeChipLine: {
    width: '44%',
    height: 12,
    borderRadius: 5,
  },
  // Two-Column Grid
  gridWrap: {
    paddingHorizontal: GRID_PADDING,
    gap: GRID_GAP,
  },
  gridRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  gridPosterBox: {
    width: GRID_CARD_WIDTH,
    height: GRID_CARD_HEIGHT,
    borderRadius: 10,
    marginBottom: 8,
  },
  gridTitleLine: {
    width: '78%',
    height: 14,
    borderRadius: 6,
    marginBottom: 5,
  },
  gridMetaLine: {
    width: '48%',
    height: 11,
    borderRadius: 5,
  },
  // Horizontal Poster Rail
  railListContent: {
    paddingHorizontal: Layout.screenPaddingH,
    gap: Layout.spacing.md,
  },
  railPosterBox: {
    width: RAIL_CARD_WIDTH,
    height: RAIL_CARD_HEIGHT,
    borderRadius: Layout.radius.lg,
    marginBottom: Layout.spacing.sm,
  },
  railTitleLine: {
    width: '86%',
    height: 13,
    borderRadius: 5,
  },
});
