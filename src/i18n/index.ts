import type { Locale } from '../types/game';
import { en } from './en';
import { pl, type TranslationKey } from './pl';

export type { TranslationKey };

const DICTS: Record<Locale, Record<TranslationKey, string>> = {
  pl,
  en,
};

export function t(
  locale: Locale,
  key: TranslationKey,
  params?: Record<string, string | number>
): string {
  const dict = DICTS[locale];
  let template = dict[key];
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      template = template.replaceAll(`{${k}}`, String(v));
    }
  }
  return template;
}
