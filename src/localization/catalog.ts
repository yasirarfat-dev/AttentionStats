import { catalogs } from './generated/catalogs';
import release from './release.json';

export type AppLanguage = keyof typeof catalogs;
export type Catalog = typeof catalogs.en.messages;

export const languages: AppLanguage[] = release.additionalLanguagesEnabled
  ? (Object.keys(catalogs) as AppLanguage[])
  : ['en'];

export function readLanguage(value: string): AppLanguage {
  return languages.find(language => language === value) ?? 'en';
}

export function languageName(language: AppLanguage): string {
  return catalogs[language].name;
}

export function languageTag(language: AppLanguage): string {
  return catalogs[language].locale;
}

export function durationUnits(language: AppLanguage) {
  return catalogs[language].durationUnits;
}

export function messages(language: AppLanguage): Catalog {
  return catalogs[language].messages;
}

export function interpolate(
  message: string,
  values: Record<string, string>,
): string {
  return message.replace(
    /\{(\w+)\}/g,
    (placeholder, name: string) => values[name] ?? placeholder,
  );
}
