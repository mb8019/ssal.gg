import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { toErrorMessage } from "@/lib/errors";
import { RequestTimeoutError } from "@/lib/http";

import { periodMapQuery } from "../api/issueMap.queries";
import type { IssueMapNode } from "../model/issueMap.types";
import type { MapPeriod } from "../model/mapPeriod";

/**
 * 기간을 바꾼 뒤 이만큼 가만히 있어야 서버에 묻는다.
 *
 * 지난 기간의 지도는 서버가 한 번에 10초에서 2분을 들여 만들고, 묻는 쪽이 기다리기를 멈춰도 끝까지 계산한다.
 * ‹ 단추를 다섯 번 빠르게 누르면 지나친 날마다 요청이 나가서, 마지막 하나만 볼 것인데 서버는 여섯 개를 한꺼번에
 * 계산했다(실제 브라우저에서 세어 보았다). 메모리가 빠듯한 서버라, 넘기는 동안에는 묻지 않고 멈춘 날만 묻는다.
 */
export const PERIOD_SETTLE_MS = 500;

/**
 * 지난 하루·한 주·한 달의 지도를 보관함에서 받아 온다. 기간을 고르지 않았으면(null) 아무것도 묻지 않는다.
 * 받는 데 길게는 2분이 걸려서(api/issueMap.api.ts의 PERIOD_WAIT_MS), 받은 것은 오래 두고 다시 쓴다.
 */
export const useIssueMapPeriod = (period: MapPeriod | null) => {
  const options = periodMapQuery(period?.from ?? "", period?.to ?? "");
  const wanted = period ? `${period.from}~${period.to}` : null;
  // 서버에 물어도 되는 기간. 처음 열린 기간(주소로 바로 왔거나 새로고침했다)은 바로 묻고, 그 뒤로 바꾼 기간은
  // 잠깐 가만히 있었을 때 묻는다.
  const [settled, setSettled] = useState(wanted);
  useEffect(() => {
    if (wanted === settled) return undefined;
    const timer = window.setTimeout(() => setSettled(wanted), PERIOD_SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [wanted, settled]);
  // 앞서 받아 둔 기간은 묻지 않는 동안에도 받아 둔 것이 바로 보인다. 그래서 돌아올 때를 따로 다루지 않는다.
  const query = useQuery({ ...options, enabled: period !== null && wanted === settled });

  // 스토리라인은 멤버를 issue_key로만 참조한다. 노드를 키로 색인해 두고 화면에서 잇는다.
  const nodesByKey = useMemo(() => {
    const index = new Map<string, IssueMapNode>();
    for (const node of query.data?.nodes ?? []) index.set(node.issue_key, node);
    return index;
  }, [query.data]);

  return {
    map: period ? query.data ?? null : null,
    nodesByKey,
    // 묻기 전에 잠깐 기다리는 동안에도 받는 중으로 보인다.
    loading: period !== null && query.isPending,
    /** 기다리는 시간이 지나 멈춘 것인지. 서버가 바쁠 뿐일 수 있어, 그냥 실패와 다르게 말한다. */
    timedOut: query.error instanceof RequestTimeoutError,
    error: query.error ? toErrorMessage(query.error) : null,
    retry: () => {
      void query.refetch();
    },
  };
};
