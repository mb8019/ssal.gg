import { afterEach, describe, expect, it } from "vitest";

import { makeTrendIssue, makeTrendRanking } from "@/test/fixtures";
import { restoreFetch, stubFetch } from "@/test/stubFetch";

import { liveTrendsApi } from "../api/liveTrends.api";
import type { TrendMember } from "./liveTrends.types";
import { readableRanking } from "./readableRanking";

const originalFetch = globalThis.fetch;
afterEach(() => restoreFetch(originalFetch));

const member = (id: string, published_at: string, collected_at?: string): TrendMember => ({
  id,
  title: `기사 ${id}`,
  url: `https://example.com/${id}`,
  source_name: "매일경제 RSS",
  source_type: "news",
  published_at,
  collected_at,
  label_status: "",
  sentiment_label: "",
});

describe("readableRanking", () => {
  it("takes nine hours off a Korean time written as universal time, and leaves the rest", () => {
    const ranking = readableRanking(makeTrendRanking({
      items: [makeTrendIssue({
        items: [
          // 한국 시각 15:40을 "15:40Z"로 적었다. 수집기는 06:50에 모았다.
          member("shifted", "2026-09-22T15:40:00Z", "2026-09-22T06:50:00Z"),
          member("right", "2026-09-22T06:00:00Z", "2026-09-22T06:50:00Z"),
          member("unknown", "2026-09-22T15:40:00Z"),
        ],
      })],
    }));

    expect(ranking.items[0].items.map((item) => item.published_at)).toEqual([
      "2026-09-22T06:40:00.000Z",
      "2026-09-22T06:00:00Z",
      // 언제 모았는지 모르면 고칠 근거가 없다.
      "2026-09-22T15:40:00Z",
    ]);
  });

  it("tidies the issue's headlines and its articles' titles", () => {
    const ranking = readableRanking(makeTrendRanking({
      items: [makeTrendIssue({
        title: "올해 추석 &quot;통행료 면제&quot; - 매일경제",
        representative_title: "올해 추석 &quot;통행료 면제&quot;",
        items: [{ ...member("a", "2026-09-22T06:00:00Z"), title: "추석 연휴 통행료 면제&hellip; | 연합뉴스" }],
      })],
    }));

    expect(ranking.items[0].title).toBe("올해 추석 \"통행료 면제\"");
    expect(ranking.items[0].representative_title).toBe("올해 추석 \"통행료 면제\"");
    expect(ranking.items[0].items[0].title).toBe("추석 연휴 통행료 면제…");
  });

  it("is applied as the ranking comes in, for every screen that reads it", async () => {
    stubFetch((url) => (url.includes("/api/trend-ranking")
      ? { status: 200, body: makeTrendRanking({ items: [makeTrendIssue({ items: [member("shifted", "2026-09-22T15:40:00Z", "2026-09-22T06:50:00Z")] })] }) }
      : undefined));

    const ranking = await liveTrendsApi.ranking(10);

    expect(ranking.items[0].items[0].published_at).toBe("2026-09-22T06:40:00.000Z");
  });
});

/** 서버가 값을 빼고 보낼 때. 수집기 상태가 통째로 빠지면 상태 카드가 멈췄다(빈 응답을 실제 화면에 넣어 보았다). */
describe("readableRanking with values the server left out", () => {
  const loose = (value: unknown) => value as never;

  it("reads an answer with nothing in it as no issues and a collector it knows nothing about", () => {
    const ranking = readableRanking(loose({}));

    expect(ranking.items).toEqual([]);
    expect(ranking.count).toBe(0);
    // 도는지 모르는 것이다. 멈췄다거나 실패했다고 적지 않는다.
    expect(ranking.collection_runtime).toMatchObject({ status: "unknown", running: false, attempt_count: 0, last_error: "" });
  });

  it("keeps the collector state the server sent", () => {
    const sent = makeTrendRanking().collection_runtime;

    expect(readableRanking(makeTrendRanking()).collection_runtime).toEqual(sent);
  });

  it("fills only the parts of the collector state that are missing", () => {
    const runtime = readableRanking(loose({ collection_runtime: { status: "running", running: true, current_stage: "article_revisit" } })).collection_runtime;

    expect(runtime).toMatchObject({ status: "running", running: true, current_stage: "article_revisit", attempt_count: 0, last_error: "" });
  });

  it("counts the issues and each issue's articles when the counts are missing", () => {
    const issue = { ...makeTrendIssue({ items: [member("a", "2026-09-22T07:00:00Z"), member("b", "2026-09-22T07:00:00Z")] }), item_count: null };
    const ranking = readableRanking(loose({ items: [issue], count: null }));

    expect(ranking.count).toBe(1);
    expect(ranking.items[0].item_count).toBe(2);
  });

  it("keeps the server's counts when they are there", () => {
    const ranking = readableRanking(makeTrendRanking({ count: 10, items: [makeTrendIssue({ item_count: 19, items: [] })] }));

    expect(ranking.count).toBe(10);
    // 기사 목록은 일부만 올 수 있다. 서버가 센 수를 받은 목록의 길이로 바꾸지 않는다.
    expect(ranking.items[0].item_count).toBe(19);
  });
});

/**
 * 서버의 순위 응답은 이슈 열 개에 4MB쯤이고 대부분은 화면이 읽지 않는 분석 자료다(2026-10-19). 받는 자리에서 화면이
 * 읽는 값만 남긴다. 1분마다 새로 받을 때마다 그만큼을 메모리에 들고 지난 것과 하나하나 견줬다.
 */
describe("readableRanking keeps only what the screens read", () => {
  const heavy = { claim_graph: { nodes: ["x".repeat(500)] }, deep_exploration: { runs: [1, 2, 3] }, body_text: "본문".repeat(200) };

  it("drops the server's analysis that no screen reads, at every level", () => {
    const issue = {
      ...makeTrendIssue({
        items: [{ ...member("a", "2026-09-07T05:00:00Z"), article_preview: "앞부분" }],
        issue_quality: {
          bias: { label: "low", score: 0.2 },
          reliability: { label: "medium", validation_status: "unvalidated_issue_projection" },
          decision_policy: { decision: "publish", abstain: false, reasons: ["thin_evidence"] },
        },
        issue_brief: { summary: "요약", keywords: ["환율"] },
        entity_profile: { priority_names: ["한국은행"] },
        issue_opinion: { label: "neutral" },
      }),
      ...heavy,
    };
    // 서버는 이슈·기사·품질 판단 안에도, 맨 위에도 화면이 읽지 않는 것을 함께 보낸다.
    (issue.items[0] as Record<string, unknown>).body_text = heavy.body_text;
    Object.assign(issue.issue_quality as object, { display_quality: heavy.claim_graph, measurement_basis: "x" });
    Object.assign((issue.issue_quality as { reliability: object }).reliability, { breakdown: heavy.claim_graph, score: 0.7 });
    Object.assign(issue.issue_brief as object, { evidence: heavy.claim_graph });
    const ranking = { ...makeTrendRanking({ items: [issue] }), article_acquisition: heavy, q_learning: heavy } as never;

    const read = readableRanking(ranking);
    const text = JSON.stringify(read);

    for (const name of ["claim_graph", "deep_exploration", "body_text", "display_quality", "measurement_basis", "breakdown", "evidence", "article_acquisition", "q_learning"]) {
      expect(text).not.toContain(`"${name}"`);
    }
    expect(text.length).toBeLessThan(JSON.stringify(ranking).length / 2);
  });

  it("keeps every value the screens read", () => {
    const quality = {
      bias: { label: "low", score: 0.2 },
      logic: { label: "medium" },
      information_value: { label: "high", score: 0.8 },
      evidence_sufficiency: { label: "thin" },
      reliability: { label: "medium", validation_status: "validated_by_outcomes" },
      decision_policy: { decision: "publish_with_caution", abstain: false, reasons: ["thin_evidence"] },
    };
    const issue = makeTrendIssue({
      sample_urls: ["https://example.com/a"],
      group_label: "positive",
      labeled_count: 1,
      unlabeled_count: 2,
      group_keywords: ["환율", "수입물가"],
      issue_brief: { summary: "요약", keywords: "환율" },
      entity_profile: { priority_names: ["한국은행"] },
      issue_opinion: { label: "neutral" },
      issue_quality: quality,
      items: [{ ...member("a", "2026-09-07T05:00:00Z", "2026-09-07T05:01:00Z"), article_preview: "앞부분", label_status: "labeled", sentiment_label: "positive" }],
    });
    const ranking = makeTrendRanking({ items: [issue], last_successful_completed_at: "2026-09-07T05:12:00Z" });

    const read = readableRanking(ranking);

    // 제목·매체 이름·시각은 읽을 모양으로 고치고(위의 시험들), 나머지는 받은 그대로다.
    expect(read).toMatchObject({
      count: 1,
      last_run_at: ranking.last_run_at,
      last_successful_completed_at: "2026-09-07T05:12:00Z",
      next_run_at: ranking.next_run_at,
      interval_minutes: 10,
      collection_running: false,
      server_time: ranking.server_time,
      collection_runtime: ranking.collection_runtime,
    });
    const { items: members, title, representative_title, source_names, ...rest } = read.items[0];
    const { items: sentMembers, ...sent } = issue;
    expect({ ...rest, title, representative_title, source_names }).toEqual({ ...sent, title, representative_title, source_names });
    expect([title, representative_title, source_names]).toEqual(["환율 급등에 수입물가 자극", "환율 급등에 수입물가 자극", ["연합뉴스", "한국경제"]]);
    expect(members[0]).toMatchObject({ id: "a", url: "https://example.com/a", source_type: "news", collected_at: "2026-09-07T05:01:00Z", article_preview: "앞부분", label_status: "labeled", sentiment_label: "positive" });
    expect(sentMembers).toHaveLength(1);
  });

  it("leaves a missing or empty part as the server sent it", () => {
    const read = readableRanking(makeTrendRanking({ items: [makeTrendIssue({ issue_quality: null, issue_brief: null })] }));

    expect(read.items[0].issue_quality).toBeNull();
    expect(read.items[0].issue_brief).toBeNull();
    expect("entity_profile" in read.items[0]).toBe(false);
  });
});

/** 평가가 아직 확인되지 않은 까닭을 나누는 데 쓰는 값(model/assessmentStatus.ts의 pendingCauses)만 더 남긴다. */
describe("readableRanking keeps what the pending causes read", () => {
  it("keeps the body length but drops the body, and keeps the data quality and the material count", () => {
    const raw = makeTrendIssue({
      items: [
        { ...member("a", "2026-11-10T01:00:00Z"), body_text: `  ${"가".repeat(250)}  ` } as TrendMember,
        member("b", "2026-11-10T01:00:00Z"),
      ],
      issue_quality: {
        evaluation_data_quality: { label: "provisional", score: 58.1, dimensions: { completeness: 65.5, provenance: 33.9 }, extra: "drop" },
        verification_material_count: 5,
        assertive_claim_risk: { label: "high" },
      } as never,
    });

    const [issue] = readableRanking(makeTrendRanking({ items: [raw] })).items;

    expect(issue.items[0].body_chars).toBe(250);
    expect("body_text" in issue.items[0]).toBe(false);
    // 본문을 모르면 수도 적지 않는다(0이 아니라 모름).
    expect("body_chars" in issue.items[1]).toBe(false);
    expect(issue.issue_quality?.evaluation_data_quality).toEqual({ label: "provisional", score: 58.1, dimensions: { completeness: 65.5, provenance: 33.9 } });
    expect(issue.issue_quality?.verification_material_count).toBe(5);
    expect(issue.issue_quality && "assertive_claim_risk" in issue.issue_quality).toBe(false);
  });
});
