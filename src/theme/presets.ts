import { MD3DarkTheme, MD3LightTheme, type MD3Theme, useTheme } from 'react-native-paper';
import type { ColorPresetId } from '../types';

export const SPACING = {
  xs: 8,
  sm: 16,
  md: 24,
} as const;

export const RADIUS = {
  card: 16,
  sheetTop: 28,
  pill: 20,
  badge: 8,
} as const;

export interface ColorPresetMeta {
  id: ColorPresetId;
  label: string;
  previewColor: string;
  light: {
    primary: string;
    onPrimary: string;
    primaryContainer: string;
    onPrimaryContainer: string;
    secondary: string;
    onSecondary: string;
    secondaryContainer: string;
    onSecondaryContainer: string;
    tertiary: string;
    onTertiary: string;
    tertiaryContainer: string;
    onTertiaryContainer: string;
    background: string;
    surface: string;
    surfaceContainerLow: string;
    surfaceContainer: string;
    surfaceContainerHigh: string;
    surfaceContainerHighest: string;
    outlineVariant: string;
  };
  dark: {
    primary: string;
    onPrimary: string;
    primaryContainer: string;
    onPrimaryContainer: string;
    secondary: string;
    onSecondary: string;
    secondaryContainer: string;
    onSecondaryContainer: string;
    tertiary: string;
    onTertiary: string;
    tertiaryContainer: string;
    onTertiaryContainer: string;
    background: string;
    surface: string;
    surfaceContainerLow: string;
    surfaceContainer: string;
    surfaceContainerHigh: string;
    surfaceContainerHighest: string;
    outlineVariant: string;
  };
}

export const COLOR_PRESETS: Record<ColorPresetId, ColorPresetMeta> = {
  ocean: {
    id: 'ocean',
    label: 'Океан',
    previewColor: '#1B6EF3',
    light: {
      primary: '#0061A4',
      onPrimary: '#FFFFFF',
      primaryContainer: '#D1E4FF',
      onPrimaryContainer: '#001D36',
      secondary: '#535F70',
      onSecondary: '#FFFFFF',
      secondaryContainer: '#D7E3F7',
      onSecondaryContainer: '#101C2B',
      tertiary: '#6B5778',
      onTertiary: '#FFFFFF',
      tertiaryContainer: '#F2DAFF',
      onTertiaryContainer: '#251431',
      background: '#F7F9FC',
      surface: '#F7F9FC',
      surfaceContainerLow: '#F1F4F9',
      surfaceContainer: '#EBEEF5',
      surfaceContainerHigh: '#E5E9F0',
      surfaceContainerHighest: '#DFE3EC',
      outlineVariant: '#C3C7CF',
    },
    dark: {
      primary: '#9ECAFF',
      onPrimary: '#003258',
      primaryContainer: '#00497D',
      onPrimaryContainer: '#D1E4FF',
      secondary: '#BBC7DB',
      onSecondary: '#253140',
      secondaryContainer: '#3B4858',
      onSecondaryContainer: '#D7E3F7',
      tertiary: '#D6BEE4',
      onTertiary: '#3B2948',
      tertiaryContainer: '#523F5F',
      onTertiaryContainer: '#F2DAFF',
      background: '#000000',
      surface: '#000000',
      surfaceContainerLow: '#0E0E11',
      surfaceContainer: '#14151A',
      surfaceContainerHigh: '#1A1A1F',
      surfaceContainerHighest: '#23252C',
      outlineVariant: '#2E3138',
    },
  },
  sage: {
    id: 'sage',
    label: 'Шалфей',
    previewColor: '#2E7D5B',
    light: {
      primary: '#1E6B4B',
      onPrimary: '#FFFFFF',
      primaryContainer: '#A8F2CB',
      onPrimaryContainer: '#002114',
      secondary: '#4D6357',
      onSecondary: '#FFFFFF',
      secondaryContainer: '#CFE9D9',
      onSecondaryContainer: '#0A1F16',
      tertiary: '#3D6373',
      onTertiary: '#FFFFFF',
      tertiaryContainer: '#C1E8FB',
      onTertiaryContainer: '#001F29',
      background: '#F6FAF7',
      surface: '#F6FAF7',
      surfaceContainerLow: '#F0F5F1',
      surfaceContainer: '#EAEFEB',
      surfaceContainerHigh: '#E4EAE5',
      surfaceContainerHighest: '#DEE4DF',
      outlineVariant: '#BFC9C2',
    },
    dark: {
      primary: '#8CD5B0',
      onPrimary: '#003824',
      primaryContainer: '#005236',
      onPrimaryContainer: '#A8F2CB',
      secondary: '#B3CCBD',
      onSecondary: '#1F352A',
      secondaryContainer: '#364B40',
      onSecondaryContainer: '#CFE9D9',
      tertiary: '#A5CCDF',
      onTertiary: '#073543',
      tertiaryContainer: '#244C5B',
      onTertiaryContainer: '#C1E8FB',
      background: '#000000',
      surface: '#000000',
      surfaceContainerLow: '#0E0E11',
      surfaceContainer: '#131614',
      surfaceContainerHigh: '#1A1A1F',
      surfaceContainerHighest: '#232725',
      outlineVariant: '#2D3430',
    },
  },
  lavender: {
    id: 'lavender',
    label: 'Лаванда',
    previewColor: '#6750A4',
    light: {
      primary: '#6750A4',
      onPrimary: '#FFFFFF',
      primaryContainer: '#EADDFF',
      onPrimaryContainer: '#21005D',
      secondary: '#625B71',
      onSecondary: '#FFFFFF',
      secondaryContainer: '#E8DEF8',
      onSecondaryContainer: '#1D192B',
      tertiary: '#7D5260',
      onTertiary: '#FFFFFF',
      tertiaryContainer: '#FFD8E4',
      onTertiaryContainer: '#31111D',
      background: '#FAF8FD',
      surface: '#FAF8FD',
      surfaceContainerLow: '#F4F1F8',
      surfaceContainer: '#EEEAF3',
      surfaceContainerHigh: '#E8E3EE',
      surfaceContainerHighest: '#E2DDE8',
      outlineVariant: '#CAC4D0',
    },
    dark: {
      primary: '#D0BCFF',
      onPrimary: '#381E72',
      primaryContainer: '#4F378B',
      onPrimaryContainer: '#EADDFF',
      secondary: '#CCC2DC',
      onSecondary: '#332D41',
      secondaryContainer: '#4A4458',
      onSecondaryContainer: '#E8DEF8',
      tertiary: '#EFB8C8',
      onTertiary: '#492532',
      tertiaryContainer: '#633B48',
      onTertiaryContainer: '#FFD8E4',
      background: '#000000',
      surface: '#000000',
      surfaceContainerLow: '#0E0E11',
      surfaceContainer: '#15141A',
      surfaceContainerHigh: '#1A1A1F',
      surfaceContainerHighest: '#24222B',
      outlineVariant: '#332F3D',
    },
  },
  amber: {
    id: 'amber',
    label: 'Янтарь',
    previewColor: '#B86A00',
    light: {
      primary: '#8B5000',
      onPrimary: '#FFFFFF',
      primaryContainer: '#FFDCBE',
      onPrimaryContainer: '#2C1600',
      secondary: '#725A42',
      onSecondary: '#FFFFFF',
      secondaryContainer: '#FEDCBE',
      onSecondaryContainer: '#291806',
      tertiary: '#57633B',
      onTertiary: '#FFFFFF',
      tertiaryContainer: '#DAE9B6',
      onTertiaryContainer: '#151F02',
      background: '#FDF9F5',
      surface: '#FDF9F5',
      surfaceContainerLow: '#F8F2EC',
      surfaceContainer: '#F2ECE5',
      surfaceContainerHigh: '#ECE5DE',
      surfaceContainerHighest: '#E6DFD7',
      outlineVariant: '#D5C3B5',
    },
    dark: {
      primary: '#FFB870',
      onPrimary: '#4A2800',
      primaryContainer: '#6A3B00',
      onPrimaryContainer: '#FFDCBE',
      secondary: '#E1C1A4',
      onSecondary: '#402C18',
      secondaryContainer: '#58422C',
      onSecondaryContainer: '#FEDCBE',
      tertiary: '#BECD9C',
      onTertiary: '#293411',
      tertiaryContainer: '#3F4B25',
      onTertiaryContainer: '#DAE9B6',
      background: '#000000',
      surface: '#000000',
      surfaceContainerLow: '#0E0E11',
      surfaceContainer: '#161412',
      surfaceContainerHigh: '#1A1A1F',
      surfaceContainerHighest: '#262320',
      outlineVariant: '#39322C',
    },
  },
  graphite: {
    id: 'graphite',
    label: 'Графит',
    previewColor: '#4A5568',
    light: {
      primary: '#434C5E',
      onPrimary: '#FFFFFF',
      primaryContainer: '#DCE3F0',
      onPrimaryContainer: '#121822',
      secondary: '#59606C',
      onSecondary: '#FFFFFF',
      secondaryContainer: '#DEE2EA',
      onSecondaryContainer: '#161B23',
      tertiary: '#5F5B71',
      onTertiary: '#FFFFFF',
      tertiaryContainer: '#E5DFF8',
      onTertiaryContainer: '#1B182B',
      background: '#F8F9FA',
      surface: '#F8F9FA',
      surfaceContainerLow: '#F2F3F5',
      surfaceContainer: '#ECEEF1',
      surfaceContainerHigh: '#E5E7EB',
      surfaceContainerHighest: '#DFE1E6',
      outlineVariant: '#C6C9D0',
    },
    dark: {
      primary: '#C2CBD9',
      onPrimary: '#242C39',
      primaryContainer: '#374050',
      onPrimaryContainer: '#DCE3F0',
      secondary: '#C2C7D0',
      onSecondary: '#2A2F38',
      secondaryContainer: '#404650',
      onSecondaryContainer: '#DEE2EA',
      tertiary: '#C9C3DC',
      onTertiary: '#302D41',
      tertiaryContainer: '#474358',
      onTertiaryContainer: '#E5DFF8',
      background: '#000000',
      surface: '#000000',
      surfaceContainerLow: '#0E0E11',
      surfaceContainer: '#141518',
      surfaceContainerHigh: '#1A1A1F',
      surfaceContainerHighest: '#24252A',
      outlineVariant: '#31333A',
    },
  },
};

export type AppColors = MD3Theme['colors'] & {
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
};

export type AppTheme = Omit<MD3Theme, 'colors'> & {
  colors: AppColors;
};

export function buildAppTheme(presetId: ColorPresetId, isDark: boolean): AppTheme {
  const preset = COLOR_PRESETS[presetId] ?? COLOR_PRESETS.ocean;
  const base = isDark ? MD3DarkTheme : MD3LightTheme;
  const tokens = isDark ? preset.dark : preset.light;

  return {
    ...base,
    dark: isDark,
    colors: {
      ...base.colors,
      primary: tokens.primary,
      onPrimary: tokens.onPrimary,
      primaryContainer: tokens.primaryContainer,
      onPrimaryContainer: tokens.onPrimaryContainer,
      secondary: tokens.secondary,
      onSecondary: tokens.onSecondary,
      secondaryContainer: tokens.secondaryContainer,
      onSecondaryContainer: tokens.onSecondaryContainer,
      tertiary: tokens.tertiary,
      onTertiary: tokens.onTertiary,
      tertiaryContainer: tokens.tertiaryContainer,
      onTertiaryContainer: tokens.onTertiaryContainer,
      background: tokens.background,
      surface: tokens.surface,
      surfaceVariant: tokens.surfaceContainerHigh,
      onSurface: isDark ? '#F1F2F6' : '#191C20',
      onSurfaceVariant: isDark ? '#A5AAB4' : '#43474E',
      onBackground: isDark ? '#F1F2F6' : '#191C20',
      outline: isDark ? '#5C616B' : '#73777F',
      outlineVariant: tokens.outlineVariant,
      error: isDark ? '#FFB4AB' : '#BA1A1A',
      onError: isDark ? '#690005' : '#FFFFFF',
      errorContainer: isDark ? '#5C1418' : '#FFDAD6',
      onErrorContainer: isDark ? '#FFDAD6' : '#410002',
      surfaceContainerLow: tokens.surfaceContainerLow,
      surfaceContainer: tokens.surfaceContainer,
      surfaceContainerHigh: tokens.surfaceContainerHigh,
      surfaceContainerHighest: tokens.surfaceContainerHighest,
      elevation: {
        level0: 'transparent',
        level1: tokens.surfaceContainerLow,
        level2: tokens.surfaceContainer,
        level3: tokens.surfaceContainerHigh,
        level4: tokens.surfaceContainerHighest,
        level5: tokens.surfaceContainerHighest,
      },
    },
  };
}

export function useAppTheme(): AppTheme {
  return useTheme<AppTheme>();
}
