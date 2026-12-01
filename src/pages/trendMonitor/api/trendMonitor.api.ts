import { postJson } from "@/lib/http";

import type { ItemLabelPayload, ItemLabelResult } from "../model/trendMonitor.types";

// 이슈 목록은 Live Trends와 같은 GET /api/trend-ranking을 쓴다. 여기서는 라벨 저장만
// 담당한다. 수집 트리거(POST /api/trend-collect)는 서버에 무거운 작업을 시키므로
// 화면에서 호출하지 않는다.

/**
 * 기사 하나의 라벨 저장을 기다리는 시간. 수집이 결과를 저장하는 동안에는 서버가 라벨 저장을 잠깐 미룬다.
 * 이 시간이 지나면 기다리기를 멈추고 "됐는지 모른다"고 알린다. 서버는 그 뒤에 저장을 끝낼 수 있다.
 */
export const LABEL_WAIT_MS = 60_000;

export const trendMonitorApi = {
  /** 기사 하나에 라벨을 단다. 이슈 하나(issue_id)로 다는 길은 몇 분씩 걸려 쓰지 않는다(model/trendMonitor.types.ts). */
  saveItemLabel: (payload: ItemLabelPayload) => postJson<ItemLabelResult>(
    "/api/trend-label",
    payload,
    undefined,
    { timeoutMs: LABEL_WAIT_MS },
  ),
};
