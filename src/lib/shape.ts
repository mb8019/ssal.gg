/**
 * 서버가 준 값의 모양을 믿지 않고 읽는다.
 *
 * 타입에는 숫자라고 적혀 있어도, 서버가 값을 빼거나 null로 보내면 화면은 "null건"이라고 적거나 그 값의 메서드를
 * 부르다 멈춘다. 응답을 받는 자리(각 화면의 model/readable*.ts)에서 이것으로 채워, 화면은 약속된 모양만 보게 한다.
 */

/** 셀 수 있는 수면 그대로, 아니면(빠졌거나 null이거나 글자면) fallback. */
export const numberOr = (value: unknown, fallback: number): number => (
  typeof value === "number" && Number.isFinite(value) ? value : fallback
);

/** 글자면 그대로, 아니면 빈 글. */
export const textOr = (value: unknown, fallback = ""): string => (typeof value === "string" ? value : fallback);

/** 글자만 든 목록으로 읽는다. 목록이 아니면 빈 목록이다. */
export const textList = (value: unknown): string[] => (
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []
);

/** 이름과 값이 든 객체면 그대로, 아니면 빈 객체. */
export const recordOr = <T extends object>(value: T | null | undefined): T => (
  typeof value === "object" && value !== null && !Array.isArray(value) ? value : ({} as T)
);
