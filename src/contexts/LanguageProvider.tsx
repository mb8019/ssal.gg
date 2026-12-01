import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";

import { setActiveLanguage } from "@/i18n/activeLanguage";
import { dictionaries, isLanguage, type Language } from "@/i18n/dictionary";

import { LanguageProviderContext } from "./language.context";

export const LANGUAGE_STORAGE_KEY = "ssal-language";

export const LanguageProvider = ({ children }: PropsWithChildren) => {
  const [language, setLanguageState] = useState<Language>(getInitialLanguage);
  // 화면 밖에서 문장을 만드는 코드(lib/errors.ts)도 같은 언어를 쓰게, 아래 화면이 그려지기 전에 맞춰 둔다.
  setActiveLanguage(language);

  // 문서 언어를 알려 주지 않으면 스크린 리더가 한국어·일본어를 영어 발음으로 읽는다.
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((nextLanguage: Language) => {
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLanguage);
    } catch {
      // 저장이 막혀 있어도 이번 방문 동안은 고른 언어로 보인다.
    }
    setLanguageState(nextLanguage);
  }, []);

  const value = useMemo(
    () => ({ language, setLanguage, copy: dictionaries[language] }),
    [language, setLanguage],
  );

  return (
    <LanguageProviderContext.Provider value={value}>
      {children}
    </LanguageProviderContext.Provider>
  );
};

const getInitialLanguage = (): Language => {
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (isLanguage(stored)) return stored;
  } catch {
    // 저장된 선택을 읽을 수 없으면 브라우저 설정을 따른다.
  }

  // "ko-KR"처럼 지역이 붙어 오므로 앞부분만 본다. 목록을 주는 브라우저는 그 순서가 곧 우선순위다.
  const preferred = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const tag of preferred) {
    const base = (tag || "").split("-")[0].toLowerCase();
    if (isLanguage(base)) return base;
  }

  return "en";
};
