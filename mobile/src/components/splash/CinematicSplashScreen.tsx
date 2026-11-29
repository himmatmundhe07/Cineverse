import React, { useEffect, useRef, useState, useCallback } from 'react';
import { StyleSheet, Animated, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import * as SplashScreen from 'expo-splash-screen';

// Toggle this flag to true when ready to re-enable video splash in production
export const ENABLE_VIDEO_SPLASH = false;

// Prevent native splash screen from auto-hiding before video is ready (only when enabled)
if (ENABLE_VIDEO_SPLASH) {
  SplashScreen.preventAutoHideAsync().catch(() => {});
} else {
  SplashScreen.hideAsync().catch(() => {});
}

// The generated Cineverse logo reveal animation video asset
const INTRO_VIDEO_SOURCE = require('../../../assets/Cineverse_logo_reveal_animation_2d394fd8_1080p.mp4');

// Session-level flag ensuring the cinematic intro plays only once per app session
let hasSplashPlayedThisSession = false;

interface CinematicSplashScreenProps {
  onFinish?: () => void;
}

export function CinematicSplashScreen({ onFinish }: CinematicSplashScreenProps) {
  if (!ENABLE_VIDEO_SPLASH) {
    return null;
  }
  // If already played in this app session, do not show again
  const [isVisible, setIsVisible] = useState(!hasSplashPlayedThisSession);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const hasFinishedRef = useRef(false);

  const finishSplash = useCallback(() => {
    if (hasFinishedRef.current) return;
    hasFinishedRef.current = true;
    hasSplashPlayedThisSession = true;

    // Smooth cinematic fade-out transition to the Home / Auth screen
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 400,
      useNativeDriver: true,
    }).start(() => {
      setIsVisible(false);
      onFinish?.();
    });
  }, [fadeAnim, onFinish]);

  // Configure Expo Video Player
  const player = useVideoPlayer(INTRO_VIDEO_SOURCE, (p) => {
    p.loop = false;
    // On web, video must be muted to satisfy browser autoplay requirements
    if (Platform.OS === 'web') {
      p.muted = true;
    }
    p.play();
  });

  useEffect(() => {
    if (!isVisible) return;

    // Safely hide the OS native splash screen once the video screen mounts
    SplashScreen.hideAsync().catch(() => {});

    // 1. Listen for video completion event
    const playToEndSubscription = player.addListener('playToEnd', () => {
      finishSplash();
    });

    // 2. Handle errors gracefully: navigate to app instead of leaving user stuck
    const statusChangeSubscription = player.addListener('statusChange', (payload) => {
      if (payload.status === 'error') {
        console.warn('Cinematic intro video error, transitioning to app:', payload.error);
        finishSplash();
      }
    });

    // 3. Fallback safety timer (7 seconds): ensures app always opens even on slow decoders
    const safetyTimeout = setTimeout(() => {
      if (!hasFinishedRef.current) {
        finishSplash();
      }
    }, 7000);

    return () => {
      playToEndSubscription.remove();
      statusChangeSubscription.remove();
      clearTimeout(safetyTimeout);
    };
  }, [player, isVisible, finishSplash]);

  if (!isVisible || hasSplashPlayedThisSession && hasFinishedRef.current) {
    return null;
  }

  return (
    <Animated.View
      style={[styles.container, { opacity: fadeAnim }]}
      pointerEvents={isVisible ? 'auto' : 'none'}
    >
      {/* Hide status bar during cinematic intro */}
      <StatusBar hidden />

      {/* Fullscreen Video View with zero controls or overlays */}
      <VideoView
        player={player}
        style={styles.video}
        contentFit="cover"
        nativeControls={false}
        showsTimecodes={false}
        requiresLinearPlayback={true}
        fullscreenOptions={{ enable: false }}
        allowsPictureInPicture={false}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000000',
    zIndex: 999999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  video: {
    width: '100%',
    height: '100%',
    backgroundColor: '#000000',
  },
});
