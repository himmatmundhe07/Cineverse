import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import {
  normalizeDiscoveryCategory,
  ExploreFilterState,
} from '../../src/constants/discovery';
import { DiscoveryFeedView } from '../../src/components/discovery/DiscoveryFeedView';
import {
  CategoriesDirectoryView,
  GenresDirectoryView,
  CountriesDirectoryView,
  LanguagesDirectoryView,
  FranchisesDirectoryView,
} from '../../src/components/discovery/DirectoryViews';
import { ExploreGridView } from '../../src/components/discovery/ExploreGridView';

function first(v?: string | string[]): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export default function BrowseCategoryScreen() {
  const params = useLocalSearchParams<{
    category?: string | string[];
    value?: string | string[];
    mediaType?: string | string[];
    sortBy?: string | string[];
    month?: string | string[];
    year?: string | string[];
    title?: string | string[];
    genres?: string | string[];
    country?: string | string[];
    language?: string | string[];
    categoryTag?: string | string[];
    franchiseId?: string | string[];
    selectFlag?: string | string[];
    familyFlag?: string | string[];
    awardsFlag?: string | string[];
    animeMode?: string | string[];
  }>();

  const slug = normalizeDiscoveryCategory(params.category);

  // 1. Directory Screens matching Reference Screenshots 1, 6, 7, 8, 10
  if (slug === 'category') return <CategoriesDirectoryView />;
  if (slug === 'genre') return <GenresDirectoryView />;
  if (slug === 'country') return <CountriesDirectoryView />;
  if (slug === 'language') return <LanguagesDirectoryView />;
  if (slug === 'franchise' && !first(params.franchiseId) && !first(params.value)) {
    return <FranchisesDirectoryView />;
  }

  // 2. 2-Column Poster Explore Screens (Screenshots 2-5, 9, and drilled-down directory targets)
  if (
    slug === 'explore' ||
    slug === 'family' ||
    slug === 'awards' ||
    slug === 'select' ||
    slug === 'anime' ||
    slug === 'franchise'
  ) {
    const titleStr = first(params.title);
    const genresParam = first(params.genres);
    const countryParam = first(params.country);
    const languageParam = first(params.language);
    const catTagParam = first(params.categoryTag);
    const franchiseParam = first(params.franchiseId) || (slug === 'franchise' ? first(params.value) : undefined);

    const initialFilters: Partial<ExploreFilterState> = {
      genres: genresParam ? genresParam.split(',').filter(Boolean) : [],
      country: countryParam || '',
      language: languageParam || '',
      categoryTag: catTagParam || '',
      franchiseId: franchiseParam || '',
      familyFlag: slug === 'family' || first(params.familyFlag) === 'true',
      awardsFlag: slug === 'awards' || first(params.awardsFlag) === 'true',
      selectFlag: slug === 'select' || first(params.selectFlag) === 'true',
      animeMode:
        slug === 'anime'
          ? 'only'
          : (first(params.animeMode) as 'all' | 'hide' | 'only') || 'all',
    };

    const routeKey = [
      slug,
      genresParam || '',
      countryParam || '',
      languageParam || '',
      catTagParam || '',
      franchiseParam || '',
      initialFilters.familyFlag ? 'fam' : '',
      initialFilters.awardsFlag ? 'awd' : '',
      initialFilters.selectFlag ? 'sel' : '',
      initialFilters.animeMode || '',
    ].join('|');

    const defaultTitle =
      titleStr ||
      (slug === 'family'
        ? 'Family Friendly'
        : slug === 'awards'
        ? 'Award Winners'
        : slug === 'select'
        ? 'Cineverse Select'
        : slug === 'anime'
        ? 'Anime'
        : undefined);

    return (
      <ExploreGridView
        initialFilters={initialFilters}
        routeKey={routeKey}
        sectionTitle={defaultTitle}
      />
    );
  }

  // 3. Dedicated Feeds (Following Activity, Monthly Ranking, Top 100, or invalid fallback)
  return (
    <DiscoveryFeedView
      rawCategory={params.category}
      rawValue={params.value}
      rawMediaType={params.mediaType}
      rawSortBy={params.sortBy}
      rawMonth={params.month}
      rawYear={params.year}
    />
  );
}
