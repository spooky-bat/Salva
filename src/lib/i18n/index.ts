import { pl, type MessageDictionary, type MessageKey } from './pl';

export type { MessageKey, MessageDictionary };

/**
 * System i18n gotowy pod tłumaczenia: słownik PL jest źródłem kluczy,
 * kolejne języki dodajemy jako obiekty typu MessageDictionary i rejestrujemy w `dictionaries`.
 */
const dictionaries: Record<string, MessageDictionary> = {
  pl,
};

let currentLocale = 'pl';

export function setLocale(locale: string): void {
  if (dictionaries[locale]) currentLocale = locale;
}

export function getLocale(): string {
  return currentLocale;
}

export function t(
  key: MessageKey,
  vars?: Record<string, string | number>
): string {
  const dict = dictionaries[currentLocale] ?? pl;
  let message: string = dict[key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      message = message.replaceAll(`{${name}}`, String(value));
    }
  }
  return message;
}

export function useI18n() {
  return { t, locale: currentLocale };
}
