import { platform } from '@/lib/platform';

export function loadStored<T>(key: string, fallback: T): T {
  const raw = platform.storage.get(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveStored<T>(key: string, value: T): void {
  try {
    platform.storage.set(key, JSON.stringify(value));
  } catch {
    // ignorujemy błędy zapisu lokalnego
  }
}
