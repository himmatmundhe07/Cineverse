import React, { useEffect, useRef, useState, useCallback } from 'react';
import { StyleSheet, Animated, Platform, Image } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import * as SplashScreen from 'expo-splash-screen';
import { DEVICE_PROFILE } from '../../utils/deviceTier';

// Enabled for production smart early-exit cold-launch splash
export const ENABLE_VIDEO_SPLASH = true;

// Minimum branding window (ms) before early exit and hard maximum fallback cap (ms)
const MIN_BRANDING_MS = 1800;
const LOW_END_BRANDING_MS = 1200;
const MAX_SPLASH_MS = 7500;

// Prevent native splash screen from auto-hiding before video is ready (only when enabled)
if (ENABLE_VIDEO_SPLASH) {
  SplashScreen.preventAutoHideAsync().catch(() => {});
} else {
  SplashScreen.hideAsync().catch(() => {});
}

// The generated Cineverse logo reveal animation video asset
const INTRO_VIDEO_SOURCE = require('../../../assets/Cineverse_logo_reveal_animation_2d394fd8_1080p.mp4');
const STATIC_LOGO_SOURCE = require('../../../assets/cineverse_rainbow_logo_transparent_8k.png');

// Session-level flag ensuring the cinematic intro plays only once per app session
let hasSplashPlayedThisSession = false;

interface CinematicSplashScreenProps {
  isReady?: boolean;
  onFinish?: () => void;
}

function CinematicSplashOverlay({ isReady = true, onFinish }: CinematicSplashScreenProps) {
  const [isVisible, setIsVisible] = useState(true);
  const [minWindowElapsed, setMinWindowElapsed] = useState(false);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const hasFinishedRef = useRef(false);

  // Configure Expo Video Player
  const player = useVideoPlayer(INTRO_VIDEO_SOURCE, (p) => {
    p.loop = false;
    // On web, video must be muted to satisfy browser autoplay requirements
    if (Platform.OS === 'web') {
      p.muted = true;
    }
    p.play();
  });

  const finishSplash = useCallback(() => {
    if (hasFinishedRef.current) return;
    hasFinishedRef.current = true;
    hasSplashPlayedThisSession = true;

    try {
      player.pause();
    } catch {
      // Ignore if player already released
    }

    // Smooth cinematic fade-out transition to the Home / Auth screen
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 350,
      useNativeDriver: true,
    }).start(() => {
      setIsVisible(false);
      onFinish?.();
    });
  }, [fadeAnim, onFinish, player]);

  useEffect(() => {
    if (!isVisible) return;

    // Safely hide the OS native splash screen once the video screen mounts
    SplashScreen.hideAsync().catch(() => {});

    // 1. Minimum branding reveal window (1800ms)
    const minTimer = setTimeout(() => {
      setMinWindowElapsed(true);
    }, MIN_BRANDING_MS);

    // 2. Hard fallback cap (7500ms) so slow decoders / cold servers never block launch
    const maxTimer = setTimeout(() => {
      finishSplash();
    }, MAX_SPLASH_MS);

    // 3. Video completion or decoder error exits immediately
    const playToEndSubscription = player.addListener('playToEnd', () => {
      finishSplash();
    });

    const statusChangeSubscription = player.addListener('statusChange', (payload) => {
      if (payload.status === 'error') {
        console.warn('Cinematic intro video error, transitioning to app:', payload.error);
        finishSplash();
      }
    });

    return () => {
      clearTimeout(minTimer);
      clearTimeout(maxTimer);
      playToEndSubscription.remove();
      statusChangeSubscription.remove();
    };
  }, [player, isVisible, finishSplash]);

  // Smart early exit once both 1.8s branding window and initial app readiness are met
  useEffect(() => {
    if (!isVisible) return;
    if (minWindowElapsed && isReady) {
      finishSplash();
    }
  }, [isVisible, minWindowElapsed, isReady, finishSplash]);

  if (!isVisible) {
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

function StaticLowEndSplashOverlay({ isReady = true, onFinish }: CinematicSplashScreenProps) {
  const [isVisible, setIsVisible] = useState(true);
  const [minWindowElapsed, setMinWindowElapsed] = useState(false);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const hasFinishedRef = useRef(false);

  const finishSplash = useCallback(() => {
    if (hasFinishedRef.current) return;
    hasFinishedRef.current = true;
    hasSplashPlayedThisSession = true;

    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 250,
      useNativeDriver: true,
    }).start(() => {
      setIsVisible(false);
      onFinish?.();
    });
  }, [fadeAnim, onFinish]);

  useEffect(() => {
    if (!isVisible) return;

    SplashScreen.hideAsync().catch(() => {});

    const minTimer = setTimeout(() => {
      setMinWindowElapsed(true);
    }, LOW_END_BRANDING_MS);

    const maxTimer = setTimeout(() => {
      finishSplash();
    }, MAX_SPLASH_MS);

    return () => {
      clearTimeout(minTimer);
      clearTimeout(maxTimer);
    };
  }, [isVisible, finishSplash]);

  useEffect(() => {
    if (!isVisible) return;
    if (minWindowElapsed && isReady) {
      finishSplash();
    }
  }, [isVisible, minWindowElapsed, isReady, finishSplash]);

  if (!isVisible) {
    return null;
  }

  return (
    <Animated.View
      style={[styles.container, { opacity: fadeAnim }]}
      pointerEvents={isVisible ? 'auto' : 'none'}
    >
      <StatusBar hidden />
      <Image source={STATIC_LOGO_SOURCE} style={styles.staticLogo} resizeMode="contain" />
    </Animated.View>
  );
}

export function CinematicSplashScreen({ isReady = true, onFinish }: CinematicSplashScreenProps) {
  if (!ENABLE_VIDEO_SPLASH || hasSplashPlayedThisSession) {
    return null;
  }

  if (DEVICE_PROFILE.isLowEndDevice) {
    return <StaticLowEndSplashOverlay isReady={isReady} onFinish={onFinish} />;
  }

  return <CinematicSplashOverlay isReady={isReady} onFinish={onFinish} />;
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
  staticLogo: {
    width: 210,
    height: 76,
  },
});
