import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * 지도에서 고른 것을 주소에 적는 이름. 기간(day·week·month)은 model/mapPeriod.ts가 따로 적는다.
 *
 * - view: 묶어서 보기(zoom)·이어진 것만 보기(links). 그 기간의 기본 방식이면 적지 않는다.
 * - unit, block: 시간 막대에서 고른 토막(단위가 시간대면 unit은 적지 않는다).
 * - group: 이어진 것만 보기에서 펼친 묶음. 번호가 아니라 그 안의 이슈 키로 적는다(지도를 새로 받으면 번호가 바뀐다).
 * - issue: 고른 이슈. 두 보기 방식이 함께 쓴다.
 * - zoom: 묶어서 보기에서 들어가 있는 묶음.
 * - storyline: 펼친 스토리라인.
 *
 * 2026-11-10 팀 요청: "기간뿐 아니라 선택한 이슈·스토리라인·필터도 URL에 남기기. 다른 화면을 다녀오거나 링크를 전달해도
 * 같은 지점을 열 수 있게". 주소에 남기므로 새로고침·뒤로 가기·링크 보내기 모두 같은 자리를 연다.
 */
export const MAP_STATE_PARAMS = ["view", "unit", "block", "group", "issue", "zoom", "storyline"] as const;

export type MapStateParam = (typeof MAP_STATE_PARAMS)[number];
export type MapStateChange = Partial<Record<MapStateParam, string | null>>;

/**
 * 주소에서 지도 상태를 읽고 바꾼다. 바꿀 것은 한 번에 넘긴다. 같은 순간에 두 번 바꾸면 두 번째가 첫 번째를 덮는다
 * (라우터는 그린 때의 주소를 기준으로 고친다).
 *
 * 바꿀 때는 방문 기록을 늘리지 않고 지금 칸을 고친다(replace). 점 하나 누를 때마다 기록이 쌓이면 뒤로 가기로 지도를
 * 떠날 수 없다. 다른 화면에 갔다가 뒤로 오면 마지막으로 고친 주소가 그대로 열린다.
 */
export const useMapState = () => {
  const [search, setSearch] = useSearchParams();
  const read = useCallback((name: MapStateParam) => search.get(name) || null, [search]);
  const update = useCallback((changes: MapStateChange) => {
    setSearch((current) => {
      const params = new URLSearchParams(current);
      for (const [name, value] of Object.entries(changes)) {
        if (value) params.set(name, value);
        else params.delete(name);
      }
      return params;
    }, { replace: true });
  }, [setSearch]);
  return { read, update };
};

/** 이 탭에서 마지막으로 본 지도의 주소. 메뉴에서 이슈 지도를 다시 열면 그 자리로 돌아간다(routes/IssueMapPage.tsx). */
export const LAST_MAP_KEY = "ssal-issue-map-search";

export const rememberMapSearch = (search: string) => {
  try {
    if (search) window.sessionStorage.setItem(LAST_MAP_KEY, search);
    else window.sessionStorage.removeItem(LAST_MAP_KEY);
  } catch {
    // 저장을 막아 둔 브라우저(사생활 보호 창 등)에서는 기억하지 않을 뿐이다.
  }
};

export const lastMapSearch = () => {
  try {
    return window.sessionStorage.getItem(LAST_MAP_KEY) ?? "";
  } catch {
    return "";
  }
};
