/**
 * 서버가 보내는 키(`insufficient_evidence`, `SHARED_ACTOR` 같은 것)를 화면에 보여 주는 규칙.
 *
 * 뜻을 아는 키는 화면마다 준비한 말로 옮기고, 모르는 키는 번역하지 않고 읽을 수 있게만 다듬는다.
 * 예전에는 화면마다 이 규칙을 따로 적어 두어서, 어떤 곳은 첫 글자를 키우고 어떤 곳은 그대로 두는 식으로 조금씩 달랐다.
 */

/** 밑줄을 띄어쓰기로 푼다. insufficient_evidence → insufficient evidence. */
export const readableKey = (key: string) => key.replaceAll("_", " ");

/** 밑줄을 풀고 낱말마다 첫 글자를 키운다. needs_review → Needs Review. 라벨링 화면의 라벨 이름처럼 이름으로 보이는 곳에 쓴다. */
export const titledKey = (key: string) => readableKey(key).replace(/\b\w/g, (letter) => letter.toUpperCase());

/**
 * 아는 키는 준비한 말로, 모르는 키는 fallback(기본 readableKey)으로 다듬어 보여 준다.
 * 준비한 말에 직접 적힌 키만 쓴다. "constructor" 같은 키가 와도 객체에 딸린 함수가 튀어나오지 않는다.
 */
export const wordForKey = (
  words: Readonly<Record<string, string>>,
  key: string,
  fallback: (key: string) => string = readableKey,
) => (Object.hasOwn(words, key) ? words[key] : fallback(key));
