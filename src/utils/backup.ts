import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { GROUP_NAME } from '../api/parser';
import type { AppSettings, BackupPayload, PlanItem } from '../types';
import { getTodayISO } from './dates';

export async function exportUserDataToJson(params: {
  importantLessonIds: string[];
  plans: PlanItem[];
  settings?: AppSettings;
}): Promise<{ exported: boolean; fileName: string }> {
  const payload: BackupPayload = {
    version: 1,
    exportedAtISO: new Date().toISOString(),
    group: GROUP_NAME,
    importantLessonIds: params.importantLessonIds,
    plans: params.plans,
    settings: params.settings,
  };

  const fileName = `asiec-9ssa251-backup-${getTodayISO()}.json`;
  const json = JSON.stringify(payload, null, 2);

  if (Platform.OS === 'web') {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
    return { exported: true, fileName };
  }

  const file = new File(Paths.cache, fileName);
  await file.write(json);

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Системное окно "Поделиться" недоступно на этом устройстве');
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Экспорт базы расписания и заметок',
    UTI: 'public.json',
  });

  return { exported: true, fileName };
}

function validateBackupPayload(raw: unknown): BackupPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Некорректный формат JSON файла');
  }

  const obj = raw as Partial<BackupPayload>;
  if (!Array.isArray(obj.importantLessonIds) || !Array.isArray(obj.plans)) {
    throw new Error('В файле отсутствуют поля importantLessonIds или plans');
  }

  const importantLessonIds = obj.importantLessonIds.filter(
    (id): id is string => typeof id === 'string'
  );

  const plans: PlanItem[] = obj.plans
    .filter(
      (item): item is PlanItem =>
        Boolean(item && typeof item.id === 'string' && typeof item.title === 'string')
    )
    .map((item, idx) => ({
      id: item.id,
      title: item.title,
      description: typeof item.description === 'string' ? item.description : undefined,
      category:
        item.category === 'debt' || item.category === 'homework' || item.category === 'plan'
          ? item.category
          : 'plan',
      dueDateISO: typeof item.dueDateISO === 'string' ? item.dueDateISO : undefined,
      subjectName: typeof item.subjectName === 'string' ? item.subjectName : undefined,
      lessonId: typeof item.lessonId === 'string' ? item.lessonId : undefined,
      completed: Boolean(item.completed),
      order: typeof item.order === 'number' ? item.order : idx,
      createdAtISO:
        typeof item.createdAtISO === 'string' ? item.createdAtISO : new Date().toISOString(),
    }));

  return {
    version: 1,
    exportedAtISO:
      typeof obj.exportedAtISO === 'string' ? obj.exportedAtISO : new Date().toISOString(),
    group: typeof obj.group === 'string' ? obj.group : GROUP_NAME,
    importantLessonIds,
    plans,
    settings: obj.settings,
  };
}

export async function importUserDataFromJson(): Promise<BackupPayload | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  let rawText = '';

  if (Platform.OS === 'web') {
    const response = await fetch(asset.uri);
    rawText = await response.text();
  } else {
    const file = new File(asset.uri);
    rawText = await file.text();
  }

  const parsed = JSON.parse(rawText) as unknown;
  return validateBackupPayload(parsed);
}
