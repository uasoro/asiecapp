import {
  APP_VERSION,
  GITHUB_LATEST_RELEASE_API,
  GITHUB_RELEASES_URL,
} from '../constants/version';

export type UpdateCheckResult =
  | {
      status: 'up_to_date';
      latestVersion: string;
    }
  | {
      status: 'update_available';
      latestVersion: string;
      releaseUrl: string;
      releaseName?: string;
    }
  | {
      status: 'error';
      message: string;
    };

function normalizeVersionParts(version: string): number[] {
  const cleaned = version.trim().replace(/^v\.?/i, '').split(/[-+]/)[0];
  return cleaned.split('.').map((part) => {
    const num = Number.parseInt(part, 10);
    return Number.isFinite(num) && num >= 0 ? num : 0;
  });
}

/**
 * Compares two semver-like strings (e.g. "0.2.0" vs "v0.2.1").
 * Returns >0 if `candidate` is newer than `current`, <0 if older, 0 if equal.
 */
export function compareVersions(current: string, candidate: string): number {
  const a = normalizeVersionParts(current);
  const b = normalizeVersionParts(candidate);
  const maxLen = Math.max(a.length, b.length, 3);

  for (let i = 0; i < maxLen; i += 1) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    if (bv !== av) {
      return bv - av;
    }
  }
  return 0;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  html_url?: string;
  name?: string;
}

export async function checkForAppUpdate(): Promise<UpdateCheckResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(GITHUB_LATEST_RELEASE_API, {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
      },
      signal: controller.signal,
    });

    if (response.status === 404) {
      return {
        status: 'up_to_date',
        latestVersion: APP_VERSION,
      };
    }

    if (!response.ok) {
      return {
        status: 'error',
        message: `Ошибка GitHub API (HTTP ${response.status})`,
      };
    }

    const data = (await response.json()) as GitHubReleaseResponse;
    const tag = typeof data.tag_name === 'string' ? data.tag_name.trim() : '';
    if (!tag) {
      return {
        status: 'error',
        message: 'Не удалось определить версию последнего релиза',
      };
    }

    if (compareVersions(APP_VERSION, tag) > 0) {
      return {
        status: 'update_available',
        latestVersion: tag.replace(/^v\.?/i, ''),
        releaseUrl:
          typeof data.html_url === 'string' && data.html_url.startsWith('http')
            ? data.html_url
            : GITHUB_RELEASES_URL,
        releaseName: typeof data.name === 'string' ? data.name : undefined,
      };
    }

    return {
      status: 'up_to_date',
      latestVersion: tag.replace(/^v\.?/i, ''),
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        status: 'error',
        message: 'Превышено время ожидания ответа от GitHub',
      };
    }
    return {
      status: 'error',
      message: 'Не удалось проверить обновления. Проверьте подключение к сети.',
    };
  } finally {
    clearTimeout(timer);
  }
}
