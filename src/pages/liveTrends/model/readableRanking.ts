import { readableTitle } from "@/lib/keywords";
import { numberOr, recordOr, textOr, textList } from "@/lib/shape";
import { publishedTime } from "@/lib/time";
import { readPublication } from "@/lib/publication";

import type { CollectionRuntime, QualityLabel, TrendIssue, TrendMember, TrendRanking } from "./liveTrends.types";

/**
 * 화면이 읽는 값만 남길 때 쓰는 목록. 타입의 키를 빠짐없이 적어야 타입 검사가 통과하므로(Record<keyof …, true>),
 * 타입에 값을 더하고 여기 적는 것을 잊으면 화면이 그 값을 못 받는 일 대신 빌드가 멈춘다.
 *
 * 서버의 순위 응답은 이슈 열 개에 4MB쯤이다(2026-10-19). 대부분은 화면이 읽지 않는 분석 자료다: 주장 그래프,
 * 출처 그래프, 탐색 기록, 110개쯤의 품질 값(이슈 하나에 50KB), 기사 본문 전체, 수집 통계(620KB). 그대로 두면
 * 순위를 1분마다 새로 받을 때마다 그만큼을 브라우저 메모리에 들고, 지난 것과 하나하나 견줬다(14ms).
 */
const RANKING_KEYS = {
  count: true, items: true, last_run_at: true, last_successful_completed_at: true, next_run_at: true,
  interval_minutes: true, collection_running: true, collection_runtime: true, server_time: true,
  publication: true,
} satisfies Record<keyof TrendRanking, true>;

const ISSUE_KEYS = {
  issue_id: true, title: true, representative_title: true, source_names: true, popularity_score: true,
  item_count: true, news_item_count: true, community_item_count: true, sample_urls: true, group_label: true,
  labeled_count: true, unlabeled_count: true, items: true, group_keywords: true, issue_brief: true,
  entity_profile: true, issue_opinion: true, issue_quality: true, source_coverage: true,
} satisfies Record<keyof TrendIssue, true>;

const MEMBER_KEYS = {
  id: true, title: true, url: true, source_name: true, source_type: true, published_at: true, collected_at: true,
  article_preview: true, label_status: true, sentiment_label: true, publisher_name: true, collection_channel: true,
  body_chars: true,
} satisfies Record<keyof TrendMember, true>;

type Quality = NonNullable<TrendIssue["issue_quality"]>;
const QUALITY_KEYS = {
  bias: true, logic: true, information_value: true, evidence_sufficiency: true, reliability: true, decision_policy: true,
  evaluation_data_quality: true, verification_material_count: true,
} satisfies Record<keyof Quality, true>;
const DATA_QUALITY_KEYS = { label: true, score: true, dimensions: true } satisfies Record<keyof NonNullable<Quality["evaluation_data_quality"]>, true>;
const LABEL_KEYS = { label: true, score: true } satisfies Record<keyof QualityLabel, true>;
const RELIABILITY_KEYS = { label: true, validation_status: true } satisfies Record<keyof NonNullable<Quality["reliability"]>, true>;
const POLICY_KEYS = { decision: true, abstain: true, reasons: true } satisfies Record<keyof NonNullable<Quality["decision_policy"]>, true>;
const BRIEF_KEYS = { summary: true, keywords: true } satisfies Record<keyof NonNullable<TrendIssue["issue_brief"]>, true>;
const PROFILE_KEYS = { priority_names: true } satisfies Record<keyof NonNullable<TrendIssue["entity_profile"]>, true>;
const OPINION_KEYS = { label: true } satisfies Record<keyof NonNullable<TrendIssue["issue_opinion"]>, true>;

/** keys에 적힌 값만 남긴다. 서버가 보낸 것이 객체가 아니면(null 같은 것) 그대로 둔다. */
const keep = <T>(value: T, keys: Record<string, true>): T => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return value;
  const source = value as Record<string, unknown>;
  return Object.fromEntries(Object.keys(keys).filter((key) => key in source).map((key) => [key, source[key]])) as T;
};

/** 품질 판단 가운데 화면이 읽는 여섯 값과, 그 안에서도 읽는 것만. */
const keepQuality = (quality: TrendIssue["issue_quality"]): TrendIssue["issue_quality"] => {
  const kept = keep(quality, QUALITY_KEYS);
  if (!kept || typeof kept !== "object") return kept;
  return {
    ...kept,
    ...("bias" in kept ? { bias: keep(kept.bias, LABEL_KEYS) } : {}),
    ...("logic" in kept ? { logic: keep(kept.logic, LABEL_KEYS) } : {}),
    ...("information_value" in kept ? { information_value: keep(kept.information_value, LABEL_KEYS) } : {}),
    ...("evidence_sufficiency" in kept ? { evidence_sufficiency: keep(kept.evidence_sufficiency, LABEL_KEYS) } : {}),
    ...("reliability" in kept ? { reliability: keep(kept.reliability, RELIABILITY_KEYS) } : {}),
    ...("decision_policy" in kept ? { decision_policy: keep(kept.decision_policy, POLICY_KEYS) } : {}),
    ...("evaluation_data_quality" in kept ? { evaluation_data_quality: keep(kept.evaluation_data_quality, DATA_QUALITY_KEYS) } : {}),
  };
};

/** 본문의 글자 수. 본문은 버리고 수만 남긴다. 서버가 본문을 빼고 보내면(값이 없으면) 모른다(undefined). */
const bodyChars = (item: TrendMember) => {
  const body = (item as TrendMember & { body_text?: unknown }).body_text;
  return typeof body === "string" ? body.trim().length : undefined;
};

const readCoverage = (value: TrendIssue["source_coverage"]): TrendIssue["source_coverage"] => {
  if (!value || typeof value !== "object") return undefined;
  const raw = recordOr(value);
  const publishers = [...new Set(textList(raw.publisher_names))].slice(0, 100);
  const channels = [...new Set(textList(raw.collection_channels))].slice(0, 100);
  return {
    publisher_names: publishers, publisher_count: Math.max(0, numberOr(raw.publisher_count, publishers.length)),
    collection_channels: channels, collection_channel_count: Math.max(0, numberOr(raw.collection_channel_count, channels.length)),
    unidentified_article_count: Math.max(0, numberOr(raw.unidentified_article_count, 0)),
    independence_status: textOr(raw.independence_status, "not_verified"), independent_reporting_count: null,
  };
};

/** 수집기 상태가 빠져 왔을 때. 도는지 모르는 것이지 멈춘 것이 아니다. */
const UNKNOWN_RUNTIME: CollectionRuntime = {
  status: "unknown",
  running: false,
  attempt_count: 0,
  last_started_at: null,
  last_finished_at: null,
  last_duration_seconds: null,
  last_error: "",
  last_error_type: "",
};

/** 수집기 상태를 화면이 읽는 모양으로 채운다. 순위(/api/trend-ranking)와 서버 상태(/api/health)에 같은 것이 실려 온다. */
export const readableRuntime = (raw: CollectionRuntime | null | undefined): CollectionRuntime => {
  const runtime = recordOr(raw);

  return {
    ...UNKNOWN_RUNTIME,
    ...runtime,
    status: textOr(runtime.status, UNKNOWN_RUNTIME.status),
    running: runtime.running === true,
    attempt_count: numberOr(runtime.attempt_count, 0),
    last_error: textOr(runtime.last_error),
    last_error_type: textOr(runtime.last_error_type),
  };
};

/**
 * 매체 이름. 수집기는 같은 매체를 받아 온 길에 따라 "연합뉴스 RSS"처럼 적는데, 읽는 사람에게는 매체만 뜻이 있다.
 * 웹과 RSS 두 길로 받아 둘 다 적힌 매체는 한 번만 남긴다.
 */
const feedName = (name: string) => name.replace(/\s*RSS$/i, "").trim();

/**
 * 순위를 받자마자 사람이 읽을 모양으로 고친다. 순위는 실시간 트렌드, 트렌드 모니터, 대시보드, 검색이 함께 쓰므로
 * 받는 자리에서 한 번만 한다.
 *
 * - 시각: 한국 시각을 세계 표준시로 적어 보내는 매체가 있어, 그대로 쓰면 "3시간 후"로 찍힌다(lib/time.ts).
 * - 제목: 끝에 붙은 알려진 매체 이름과 풀리지 않은 부호를 정리한다(lib/keywords.ts의 readableTitle). 그 이슈를
 *   다룬 매체의 줄임말 꼬리(" | 연합")는 화면이 trendHeadline으로 한 번 더 뗀다.
 * - 빠진 값: 수집기 상태가 통째로 빠져 오면 상태 카드가 멈췄다(빈 응답을 넣어 보았다). "알 수 없음"으로 채우고,
 *   빠진 개수는 받은 것의 수로 적는다.
 * - 크기: 화면이 읽는 값만 남긴다(위의 *_KEYS). 4MB쯤 오던 순위가 브라우저에는 200KB쯤으로 남는다.
 */
export const readableRanking = (ranking: TrendRanking): TrendRanking => {
  const items = (ranking.items ?? []).map((issue) => {
    const members = (issue.items ?? []).map((item) => ({
      ...keep(item, MEMBER_KEYS),
      ...(bodyChars(item) === undefined ? {} : { body_chars: bodyChars(item) }),
      title: readableTitle(item.title ?? ""),
      source_name: feedName(item.source_name ?? ""),
      published_at: publishedTime(item.published_at, item.collected_at),
    }));
    return {
      ...keep(issue, ISSUE_KEYS),
      ...("source_coverage" in issue ? { source_coverage: readCoverage(issue.source_coverage) } : {}),
      ...("issue_quality" in issue ? { issue_quality: keepQuality(issue.issue_quality) } : {}),
      ...("issue_brief" in issue ? { issue_brief: keep(issue.issue_brief, BRIEF_KEYS) } : {}),
      ...("entity_profile" in issue ? { entity_profile: keep(issue.entity_profile, PROFILE_KEYS) } : {}),
      ...("issue_opinion" in issue ? { issue_opinion: keep(issue.issue_opinion, OPINION_KEYS) } : {}),
      title: readableTitle(issue.title ?? ""),
      representative_title: readableTitle(issue.representative_title ?? ""),
      source_names: [...new Set((issue.source_names ?? []).map(feedName).filter(Boolean))],
      item_count: numberOr(issue.item_count, members.length),
      items: members,
    };
  });
  return {
    ...keep(ranking, RANKING_KEYS),
    ...("publication" in ranking ? { publication: readPublication(ranking.publication) } : {}),
    items,
    count: numberOr(ranking.count, items.length),
    collection_runtime: readableRuntime(ranking.collection_runtime),
  };
};
