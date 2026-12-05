import { useWindowDimensions } from 'react-native';

export const MAX_CONTENT_WIDTH = 1140;

export interface ResponsiveLayout {
  width: number;
  height: number;
  isTablet: boolean;
  isDesktop: boolean;
  contentWidth: number;
  gridColumns: number;
  collectionColumns: number;
  directoryColumns: number;
}

export function getResponsiveLayout(width: number, height: number): ResponsiveLayout {
  const safeWidth = Math.max(320, width);
  const isTablet = safeWidth >= 680;
  const isDesktop = safeWidth >= 1024;
  const contentWidth = Math.min(safeWidth, MAX_CONTENT_WIDTH);

  const gridColumns = safeWidth >= 1080 ? 4 : safeWidth >= 680 ? 3 : 2;
  const collectionColumns = safeWidth >= 1080 ? 3 : safeWidth >= 680 ? 2 : 1;
  const directoryColumns = safeWidth >= 1024 ? 4 : safeWidth >= 680 ? 3 : 2;

  return {
    width: safeWidth,
    height,
    isTablet,
    isDesktop,
    contentWidth,
    gridColumns,
    collectionColumns,
    directoryColumns,
  };
}

export function useResponsiveLayout(): ResponsiveLayout {
  const { width, height } = useWindowDimensions();
  return getResponsiveLayout(width, height);
}
