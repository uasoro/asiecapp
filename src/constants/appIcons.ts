import type { ImageSourcePropType } from 'react-native';
import type { AppIconId } from '../types';

export interface AppIconOption {
  id: AppIconId;
  label: string;
  source: ImageSourcePropType;
}

/**
 * Exact display order requested:
 * Dark, Light, NewYear, Аметист, Закат, Космос, Лед, Google
 */
export const APP_ICONS: AppIconOption[] = [
  { id: 'dark', label: 'Dark', source: require('../../assets/icons/dark.png') },
  { id: 'light', label: 'Light', source: require('../../assets/icons/light.png') },
  { id: 'newyear', label: 'NewYear', source: require('../../assets/icons/newyear.png') },
  { id: 'amethyst', label: 'Аметист', source: require('../../assets/icons/amethyst.png') },
  { id: 'sunset', label: 'Закат', source: require('../../assets/icons/sunset.png') },
  { id: 'space', label: 'Космос', source: require('../../assets/icons/space.png') },
  { id: 'ice', label: 'Лед', source: require('../../assets/icons/ice.png') },
  { id: 'google', label: 'Google', source: require('../../assets/icons/google.png') },
];

export function getAppIconMeta(id: AppIconId): AppIconOption {
  return APP_ICONS.find((item) => item.id === id) ?? APP_ICONS[0];
}
