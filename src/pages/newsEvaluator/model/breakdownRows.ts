import { readableKey } from "@/i18n/serverKeys";

/**
 * 점수 세부 항목(breakdown)을 화면에 적을 줄로 바꾼다.
 *
 * 처음에는 값이 모두 숫자였다. 서버가 관심도의 세부 항목에 글자("listing_only")와 측정값 묶음
 * (count_measurements: 항목마다 { value, status, used_in_score, … })을 넣기 시작했고, 화면은 그 묶음을 그대로
 * 그리려다 멈췄다(React는 객체를 글자로 그리지 못한다). 저장된 평가 어느 것이든 세부 항목을 펼치면 화면이 통째로
 * 오류 카드로 바뀌었다. 서버가 무엇을 더 넣어도 멈추지 않게, 적을 수 있는 것만 줄로 만든다.
 */
export type BreakdownRow = {
  /** 줄을 가려내는 이름. 묶음 안의 것은 "묶음.항목"이다. */
  id: string;
  label: string;
  value: string | number;
  /** 측정값의 상태("synthetic default" 같은 것). 없으면 빈 글. */
  status: string;
  /** 서버가 이 값을 점수에 쓰지 않았다고 밝혔다. */
  unused: boolean;
};

type Plain = string | number | boolean;

const isRecord = (value: unknown): value is Record<string, unknown> => (
  typeof value === "object" && value !== null && !Array.isArray(value)
);

const isPlain = (value: unknown): value is Plain => (
  typeof value === "string" || typeof value === "number" || typeof value === "boolean"
);

/** 숫자는 그대로, 서버 값("listing_only")은 밑줄을 풀어 적는다. */
const textOf = (value: Plain): string | number => (
  typeof value === "number" ? value : readableKey(String(value))
);

const rowsFor = (id: string, key: string, value: unknown): BreakdownRow[] => {
  const row = (shown: string | number, status = "", unused = false): BreakdownRow[] => (
    shown === "" ? [] : [{ id, label: readableKey(key), value: shown, status, unused }]
  );

  if (isPlain(value)) return row(textOf(value));
  if (Array.isArray(value)) return row(value.filter(isPlain).map(textOf).join(", "));
  // 측정값 하나: { value, status, used_in_score, unit, source, measured_at }
  if (isRecord(value) && isPlain(value.value)) {
    return row(
      textOf(value.value),
      typeof value.status === "string" ? readableKey(value.status) : "",
      value.used_in_score === false,
    );
  }
  return [];
};

export const breakdownRows = (breakdown: unknown): BreakdownRow[] => {
  if (!isRecord(breakdown)) return [];

  return Object.entries(breakdown).flatMap(([key, value]) => {
    const own = rowsFor(key, key, value);
    if (own.length > 0 || !isRecord(value)) return own;
    // 묶음이면 안의 것을 한 줄씩 적는다. 그보다 깊이 든 것은 적지 않는다.
    return Object.entries(value).flatMap(([child, inner]) => rowsFor(`${key}.${child}`, child, inner));
  });
};
