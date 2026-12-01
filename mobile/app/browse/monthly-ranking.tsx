import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { DiscoveryFeedView } from '../../src/components/discovery/DiscoveryFeedView';

export default function MonthlyRankingScreen() {
  const params = useLocalSearchParams<{
    mediaType?: string | string[];
    month?: string | string[];
    year?: string | string[];
  }>();

  return (
    <DiscoveryFeedView
      rawCategory="monthly-ranking"
      rawMediaType={params.mediaType}
      rawMonth={params.month}
      rawYear={params.year}
    />
  );
}
