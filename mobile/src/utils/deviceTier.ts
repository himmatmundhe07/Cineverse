import { Platform } from 'react-native';
import * as Device from 'expo-device';
import type { TmdbBackdropSize, TmdbPosterSize } from './tmdbImages';

export interface DeviceProfile {
  totalRamGB: number | null;
  isLowEndDevice: boolean;
  listPosterSize: TmdbPosterSize;
  detailPosterSize: TmdbPosterSize;
  backdropSize: TmdbBackdropSize;
  listWindowSize: number;
  imageTransitionMs: number;
}

const totalRamGB = Device.totalMemory ? Device.totalMemory / 1024 ** 3 : null;
const isLowEndDevice =
  Platform.OS === 'android' &&
  ((totalRamGB !== null && totalRamGB <= 3.5) ||
    (Device.deviceYearClass !== null &&
      Device.deviceYearClass !== undefined &&
      Device.deviceYearClass <= 2019));

export const DEVICE_PROFILE: DeviceProfile = {
  totalRamGB,
  isLowEndDevice,
  listPosterSize: isLowEndDevice ? 'w185' : 'w342',
  detailPosterSize: isLowEndDevice ? 'w342' : 'w500',
  backdropSize: isLowEndDevice ? 'w500' : 'w780',
  listWindowSize: isLowEndDevice ? 3 : 5,
  imageTransitionMs: isLowEndDevice ? 0 : 150,
};
