import {EN_TRANSLATIONS} from './locales/en';
import {FEATURED_LOCALES_PART1} from './locales/featuredPart1';
import {FEATURED_LOCALES_PART2} from './locales/featuredPart2';
import type {SiteTranslations} from './types';

export const BUILTIN_LOCALES: Record<string, SiteTranslations> = {
  en: EN_TRANSLATIONS,
  ...FEATURED_LOCALES_PART1,
  ...FEATURED_LOCALES_PART2,
};

/**
 * Flatten SiteTranslations into a deterministic string map for on-demand translation
 * of any world language not already curated in BUILTIN_LOCALES.
 */
export function flattenTranslations(obj: unknown, prefix = ''): Record<string, string> {
  const result: Record<string, string> = {};
  if (typeof obj === 'string') {
    result[prefix] = obj;
    return result;
  }
  if (Array.isArray(obj)) {
    obj.forEach((item, index) => {
      Object.assign(result, flattenTranslations(item, `${prefix}[${index}]`));
    });
    return result;
  }
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      const nextKey = prefix ? `${prefix}.${k}` : k;
      Object.assign(result, flattenTranslations(v, nextKey));
    }
  }
  return result;
}

/**
 * Reconstruct a typed SiteTranslations object from translated flat keys,
 * falling back to English for any missing keys.
 */
export function unflattenTranslations(
  flat: Record<string, string>,
  fallback: SiteTranslations = EN_TRANSLATIONS,
): SiteTranslations {
  const clone = JSON.parse(JSON.stringify(fallback)) as unknown;

  const assignPath = (target: unknown, pathKey: string, val: string) => {
    const tokens = pathKey
      .replace(/\[(\d+)\]/g, '.$1')
      .split('.')
      .filter(Boolean);
    let cursor = target as Record<string, unknown>;
    for (let i = 0; i < tokens.length - 1; i++) {
      const token = tokens[i];
      if (!cursor || typeof cursor !== 'object' || !(token in cursor)) return;
      cursor = cursor[token] as Record<string, unknown>;
    }
    const last = tokens[tokens.length - 1];
    if (cursor && typeof cursor === 'object' && last in cursor && typeof cursor[last] === 'string') {
      cursor[last] = val;
    }
  };

  for (const [k, v] of Object.entries(flat)) {
    if (typeof v === 'string' && v.trim()) {
      assignPath(clone, k, v.trim());
    }
  }

  return clone as SiteTranslations;
}
