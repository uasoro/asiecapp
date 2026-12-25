import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

interface DynamicIconNativeModule {
  setIcon(iconName: string): Promise<boolean>;
  getIcon(): Promise<string>;
}

const nativeModule =
  Platform.OS === 'android'
    ? requireOptionalNativeModule<DynamicIconNativeModule>('DynamicIcon')
    : null;

export function isDynamicIconSupported(): boolean {
  return nativeModule !== null;
}

export async function setNativeAppIcon(iconName: string): Promise<boolean> {
  if (!nativeModule) return false;
  return nativeModule.setIcon(iconName);
}

export async function getNativeAppIcon(): Promise<string | null> {
  if (!nativeModule) return null;
  return nativeModule.getIcon();
}
