import type { Picture, Size } from './types';

/** Builds a picture from a template-literal drawing: one line per row, `#` filled, `.` empty. */
export function picture(id: string, size: Size, en: string, hu: string, de: string, art: string): Picture {
  const rows = art
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  return { id, size, names: { en, hu, de }, rows };
}
