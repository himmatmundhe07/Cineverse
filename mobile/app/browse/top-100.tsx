import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { DiscoveryFeedView } from '../../src/components/discovery/DiscoveryFeedView';

export default function Top100Screen() {
  const params = useLocalSearchParams<{
    mediaType?: string | string[];
  }>();

  return (
    <DiscoveryFeedView
      rawCategory="top-100"
      rawMediaType={params.mediaType}
    />
  );
}
