import { createContext, useContext } from 'react';
import type { AppLanguage } from './catalog';

export const LanguageContext = createContext<{
  language: AppLanguage;
  chooseLanguage: (language: AppLanguage) => Promise<void>;
}>({
  language: 'en',
  chooseLanguage: async () => {
    throw new Error('App language is unavailable');
  },
});

export const useLanguage = () => useContext(LanguageContext);
