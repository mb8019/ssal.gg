import { en } from "./en";
import { ja } from "./ja";
import { ko } from "./ko";

// 화면의 언어 목록에 이 순서로 보여 준다.
export const languages = ["ko", "en", "ja"] as const;

export type Language = (typeof languages)[number];

/**
 * 영어 사전이 기준 모양이다.
 *
 * 다른 사전은 이 타입으로 선언해 두었으므로, 문구를 새로 넣고 한 언어라도 빼먹으면
 * 타입 검사에서 걸린다. 한 언어만 빈 화면이 되는 일을 막는 장치다.
 */
export type Dictionary = typeof en;

export const dictionaries: Record<Language, Dictionary> = { ko, en, ja };

export const isLanguage = (value: unknown): value is Language => (
  typeof value === "string" && (languages as readonly string[]).includes(value)
);
