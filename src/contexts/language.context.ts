import { createContext } from "react";

import type { Dictionary, Language } from "@/i18n/dictionary";

export type LanguageProviderState = {
  language: Language;
  setLanguage: (language: Language) => void;
  /** 지금 고른 언어의 화면 문구. */
  copy: Dictionary;
};

export const LanguageProviderContext = createContext<LanguageProviderState | null>(null);
