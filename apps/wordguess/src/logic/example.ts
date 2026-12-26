import type { WordLang } from './letters';

/** One example guess per language, chosen so that all three marks appear (a test checks it with the real marker). */
export const DIAGRAM: Record<WordLang, { guess: string; answer: string }> = {
  en: { guess: 'adult', answer: 'album' },
  hu: { guess: 'agancs', answer: 'angol' },
  de: { guess: 'adler', answer: 'abend' },
};
