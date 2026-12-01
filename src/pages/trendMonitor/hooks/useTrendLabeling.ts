import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { toErrorMessage } from "@/lib/errors";
import { ApiError, RequestTimeoutError } from "@/lib/http";
import { useSystemStatus } from "@pages/dashboard/hooks/useSystemStatus";
import { rankingQuery } from "@pages/liveTrends/api/liveTrends.queries";
import { useTrendRanking } from "@pages/liveTrends/hooks/useTrendRanking";
import type { TrendIssue } from "@pages/liveTrends/model/liveTrends.types";

import { trendMonitorApi } from "../api/trendMonitor.api";
import type { SentimentLabel } from "../model/trendMonitor.types";

/**
 * 이슈 하나의 라벨 저장 상태. 이슈마다 따로 둔다. done·total은 기사 몇 개 중 몇 개를 저장했는지다.
 *
 * 예전에는 저장 하나만 기억해서, A를 저장하는 동안 B를 누르면 A의 단추가 다시 눌리는 모양이 되고 A의 결과는
 * 사라졌다. 결과도 화면 맨 위 한 줄에만 떠서, 아래쪽 이슈를 누른 사람은 보지 못했다.
 */
export type LabelSave =
  | { status: "saving"; label: SentimentLabel; startedAt: number; done: number; total: number }
  /** skipped는 서버의 기사 목록에서 이미 빠져 라벨을 달 수 없었던 기사 수다. */
  | { status: "saved"; label: SentimentLabel; changed: number; skipped: number }
  | { status: "failed"; label: SentimentLabel; message: string; done: number; total: number }
  /**
   * 이슈의 기사가 모두 서버의 기사 목록에서 빠져 있어 하나도 달지 못했다. 서버가 실패한 것이 아니라 화면의 목록이
   * 낡은 것이라, 실패와 다르게 말한다. 예전에는 코드의 영어 문장이 어느 언어의 화면에나 그대로 나왔다.
   */
  | { status: "gone"; label: SentimentLabel; total: number }
  /** 기다리는 시간이 지나 기다리기를 멈췄다. 서버는 그 뒤에 저장을 끝낼 수도 있다. */
  | { status: "unsure"; label: SentimentLabel; done: number; total: number };

/** 서버의 기사 목록에서 이미 빠진 기사(보관 기간이 지났다). 그 기사만 건너뛴다. */
const isGone = (error: unknown) => error instanceof ApiError && error.status === 400 && /item not found/i.test(error.message);

export const useTrendLabeling = () => {
  const queryClient = useQueryClient();
  // 목록은 Live Trends와 같은 queryKey를 쓰므로 요청이 중복되지 않는다.
  // 라벨링 중에는 화면이 흔들리지 않도록 폴링하지 않는다.
  const ranking = useTrendRanking({ poll: false });
  // 머리글의 서버 상태와 같은 요청이다(1분마다). 수집이 도는지 본다.
  const { health } = useSystemStatus();
  const collection = health?.collection_runtime ?? null;
  const collecting = Boolean(collection?.running);
  const [saves, setSaves] = useState<Readonly<Record<string, LabelSave>>>({});

  const refetchRanking = () => queryClient.invalidateQueries({ queryKey: rankingQuery.queryKey });

  // 수집이 끝나면 목록을 다시 받는다. 수집 중에 기다리다 멈춘 저장이 그 사이 끝났는지 여기서 드러난다.
  const wasCollecting = useRef(collecting);
  useEffect(() => {
    if (wasCollecting.current && !collecting) void queryClient.invalidateQueries({ queryKey: rankingQuery.queryKey });
    wasCollecting.current = collecting;
  }, [collecting, queryClient]);

  /**
   * 이슈에 라벨을 단다. 이슈에 묶인 기사마다 차례로 저장한다(model/trendMonitor.types.ts). 한 기사에서 서버가 답하지
   * 않으면 거기서 멈춘다. 서버가 막혀 있는데 나머지 기사를 계속 보내면 기다리는 요청만 쌓인다.
   */
  const saveLabel = async (issue: TrendIssue, label: SentimentLabel, note: string) => {
    const settle = (save: LabelSave) => setSaves((current) => ({ ...current, [issue.issue_id]: save }));
    const ids = issue.items.map((member) => member.id).filter(Boolean);
    const total = ids.length;
    const startedAt = Date.now();
    let changed = 0;
    let skipped = 0;
    settle({ status: "saving", label, startedAt, done: 0, total });

    for (const item_id of ids) {
      try {
        await trendMonitorApi.saveItemLabel({ item_id, label, note });
        changed += 1;
      } catch (error) {
        if (isGone(error)) {
          skipped += 1;
        } else {
          const done = changed + skipped;
          settle(error instanceof RequestTimeoutError
            ? { status: "unsure", label, done, total }
            : { status: "failed", label, message: toErrorMessage(error), done, total });
          throw error;
        }
      }
      settle({ status: "saving", label, startedAt, done: changed + skipped, total });
    }

    if (changed === 0) {
      settle({ status: "gone", label, total });
      throw new Error("none of this issue's articles are on the server any more");
    }
    settle({ status: "saved", label, changed, skipped });
    // 목록을 다시 받아야 group_label과 labeled_count가 서버 것으로 맞는다. 수집 중에는 서버가 순위를 새로 만들지
    // 않아 한동안 예전 것이 오므로, 그동안은 아래 issues가 저장한 라벨을 겹쳐 보여 준다.
    // 재조회 실패가 저장 실패로 보이지 않도록 기다리지 않는다.
    void refetchRanking();
  };

  // 서버가 저장했다고 답한 이슈는, 다시 받은 목록이 아직 예전 것이라도 저장한 라벨로 보여 준다.
  const issues = useMemo(() => ranking.issues.map((issue) => {
    const save = saves[issue.issue_id];
    if (save?.status !== "saved" || issue.group_label === save.label) return issue;
    return {
      ...issue,
      group_label: save.label,
      labeled_count: Math.max(issue.labeled_count, save.changed),
      unlabeled_count: Math.max(0, issue.item_count - save.changed),
    };
  }), [ranking.issues, saves]);

  return {
    ranking: ranking.ranking,
    issues,
    loading: ranking.loading,
    error: ranking.error,
    refresh: ranking.refresh,
    saveLabel,
    saves,
    /** 수집이 도는 중이면 그 단계와 시작 시각. 이 동안에는 저장이 늦어질 수 있다. */
    collection: collecting ? { stage: collection?.current_stage ?? "", startedAt: collection?.last_started_at ?? null } : null,
  };
};
