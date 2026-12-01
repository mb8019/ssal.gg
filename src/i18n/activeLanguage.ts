import type { Language } from "./dictionary";

/**
 * 지금 화면의 언어. React 밖의 코드가 문장을 만들 때 쓴다(lib/errors.ts의 요청 오류 문장).
 *
 * 화면 안에서는 useLanguage()를 쓴다. 이 값은 LanguageProvider가 그릴 때마다 맞춰 두므로, 그 아래 화면이
 * 그려지는 동안에는 늘 고른 언어와 같다.
 */
let active: Language = "en";

export const activeLanguage = () => active;

export const setActiveLanguage = (language: Language) => {
  active = language;
};
