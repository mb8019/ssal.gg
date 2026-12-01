import { describe, expect, it } from "vitest";

import type { IssueArchiveSearch } from "./issueArchive.types";
import { byHour, dayHasMore, findDay, issuesOfDay } from "./archiveDays";

/**
 * 진짜 보관함을 흉내 낸다. 최근 순으로 늘어선 기록 12만 건, 하루 6천 건꼴이고 날마다 양이 조금씩 다르다.
 * 서버가 자리를 셀 때 앞줄을 다 훑으므로, 요청 수를 세어 너무 많이 묻지 않는지도 본다.
 */
const archive = (days = 20) => {
  const issues: { key: string; title: string; observed_at: string }[] = [];
  for (let back = 0; back < days; back++) {
    const perDay = 4000 + back * 200;
    for (let index = 0; index < perDay; index++) {
      // 그날 23시부터 0시까지 고르게 흩어 둔다(최근 순).
      const at = new Date(2026, 8, 23 - back, 23, 0, 0);
      at.setMinutes(-Math.floor((index * 23 * 60) / perDay));
      issues.push({ key: `cluster-${back}-${index}`, title: `${back}일 전 이슈 ${index}`, observed_at: at.toISOString() });
    }
  }

  const asked: number[] = [];
  const probe = (offset: number): Promise<IssueArchiveSearch> => {
    asked.push(offset);
    return Promise.resolve({
      issues: issues.slice(offset, offset + 1),
      has_more: offset + 1 < issues.length,
      next_offset: offset + 1,
      counts: { nodes: issues.length, edges: 0, storylines: 0 },
      semantics: "archived observations",
    });
  };
  return { issues, probe, asked };
};

const dayText = (back: number) => new Date(2026, 8, 23 - back).toLocaleDateString("sv-SE");

describe("findDay", () => {
  it("lands on the start of the chosen day, or just before it", async () => {
    const { issues, probe } = archive();

    const found = await findDay(dayText(3), probe);

    expect(found.kind).toBe("found");
    const offset = found.kind === "found" ? found.offset : -1;
    const firstOfDay = issues.findIndex((issue) => issue.title.startsWith("3일 전"));
    // 찾은 자리는 그날 시작보다 앞서되, 몇 쪽(300건) 안쪽이어야 한다. 남은 것은 받아서 날짜로 거른다.
    expect(offset).toBeLessThanOrEqual(firstOfDay);
    expect(firstOfDay - offset).toBeLessThanOrEqual(300);
  });

  it("asks the server only a handful of times, even for a day two weeks back", async () => {
    const { probe, asked } = archive();

    await findDay(dayText(14), probe);

    // 자리마다 앞줄을 훑는 서버라 한 번이 0.3초쯤 든다. 반씩 나누기만 할 때(열일곱 번)보다 적게 묻는다.
    // 마지막 한 번은 떠나기 전에 목록이 밀리지 않았는지 다시 짚는 몫이다.
    expect(asked.length).toBeLessThanOrEqual(13);
  });

  it("does not run away even for the oldest day kept", async () => {
    const { probe, asked } = archive();

    const found = await findDay(dayText(19), probe);

    expect(found.kind).toBe("found");
    expect(asked.length).toBeLessThanOrEqual(18);
  });

  it("still finishes when thousands of records share one time, as the real archive does", async () => {
    // 수집 한 바퀴가 통째로 같은 시각으로 기록된다. 시각으로 어림잡는 것만으로는 그 안을 가를 수 없다.
    const rows = [0, 1, 2, 3].flatMap((back) => Array.from({ length: 5000 }, (_, index) => ({
      key: `cluster-${back}-${index}`,
      title: `${back}일 전 이슈 ${index}`,
      observed_at: new Date(2026, 8, 23 - back, 4, 0).toISOString(),
    })));
    const asked: number[] = [];
    const probe = (offset: number): Promise<IssueArchiveSearch> => {
      asked.push(offset);
      return Promise.resolve({
        issues: rows.slice(offset, offset + 1),
        has_more: offset + 1 < rows.length,
        next_offset: offset + 1,
        counts: { nodes: rows.length, edges: 0, storylines: 0 },
        semantics: "",
      });
    };

    const found = await findDay(dayText(2), probe);

    expect(found.kind).toBe("found");
    const offset = found.kind === "found" ? found.offset : -1;
    expect(offset).toBeLessThanOrEqual(10000);
    expect(10000 - offset).toBeLessThanOrEqual(300);
    expect(asked.length).toBeLessThanOrEqual(20);
  });

  it("does not crawl one row at a time when the guess keeps landing at the edge", async () => {
    // 늦게까지 남은 기록 하나 뒤로, 고른 날이 끝나기 직전 시각이 몇만 건 이어지는 모양이다.
    // 시각으로 어림잡으면 늘 구간 끝을 짚어 한 칸씩만 줄어든다. 가운데를 짚는 대비책이 없으면 수백 번을 묻는다.
    const rows = [
      { key: "late", title: "다음 날 늦게까지 남은 이슈", observed_at: new Date(2026, 8, 23, 12).toISOString() },
      ...Array.from({ length: 20000 }, (_, index) => ({
        key: `cluster-${index}`,
        title: `이슈 ${index}`,
        observed_at: new Date(2026, 8, 22, 23, 59, 59, 999).toISOString(),
      })),
    ];
    const asked: number[] = [];
    const probe = (offset: number): Promise<IssueArchiveSearch> => {
      asked.push(offset);
      return Promise.resolve({
        issues: rows.slice(offset, offset + 1),
        has_more: offset + 1 < rows.length,
        next_offset: offset + 1,
        counts: { nodes: rows.length, edges: 0, storylines: 0 },
        semantics: "",
      });
    };

    const found = await findDay(dayText(1), probe);

    expect(found.kind).toBe("found");
    expect(asked.length).toBeLessThanOrEqual(20);
  });

  it("steps back when a collection run pushes the list along while it searches", async () => {
    const { issues, probe } = archive();
    let asked = 0;
    // 여섯 번째 요청 뒤로 수집이 한 바퀴 돌아, 오늘 기록 1,500건이 목록 맨 앞에 새로 들어온다.
    const fresh = Array.from({ length: 1500 }, (_, index) => ({
      key: `fresh-${index}`,
      title: `새로 들어온 이슈 ${index}`,
      observed_at: new Date(2026, 8, 23, 23, 30).toISOString(),
    }));
    const shifting = (offset: number): Promise<IssueArchiveSearch> => {
      asked += 1;
      if (asked < 6) return probe(offset);
      const rows = [...fresh, ...issues];
      return Promise.resolve({
        issues: rows.slice(offset, offset + 1),
        has_more: offset + 1 < rows.length,
        next_offset: offset + 1,
        counts: { nodes: rows.length, edges: 0, storylines: 0 },
        semantics: "",
      });
    };

    const found = await findDay(dayText(3), shifting);

    // 밀린 뒤의 목록에서 그날은 1,500건 뒤에서 시작한다. 찾은 자리가 그보다 뒤면 그날의 늦은 시간이 빠진다.
    const firstOfDay = 1500 + issues.findIndex((issue) => issue.title.startsWith("3일 전"));
    const offset = found.kind === "found" ? found.offset : -1;
    expect(offset).toBeLessThanOrEqual(firstOfDay);
  });

  it("steps back when records ahead of the day drop out just as it finishes", async () => {
    // 좁히기를 다 마친 바로 그때 앞쪽 기록 2,000건이 빠진다. 그날이 그만큼 앞으로 당겨져, 찾은 자리가 그날 안쪽이 된다.
    // 목록은 누가 보든 말든 바뀐 것이라, 결과는 바뀐 목록에 대 본다. 찾기가 떠나기 전 확인하려고 같은 자리를 다시
    // 읽는 그 순간부터 바뀐 목록을 돌려준다.
    const { issues, probe } = archive();
    const dropped = issues.slice(2000);
    const seen = new Set<number>();
    let changed = false;
    const dropping = (offset: number): Promise<IssueArchiveSearch> => {
      if (seen.has(offset)) changed = true;
      seen.add(offset);
      if (!changed) return probe(offset);
      return Promise.resolve({
        issues: dropped.slice(offset, offset + 1),
        has_more: offset + 1 < dropped.length,
        next_offset: offset + 1,
        counts: { nodes: dropped.length, edges: 0, storylines: 0 },
        semantics: "",
      });
    };

    const found = await findDay(dayText(3), dropping);

    const firstOfDay = dropped.findIndex((issue) => issue.title.startsWith("3일 전"));
    const offset = found.kind === "found" ? found.offset : -1;
    expect(offset).toBeLessThanOrEqual(firstOfDay);
  });

  it("finds today at the very front without searching", async () => {
    const { probe, asked } = archive();

    expect(await findDay(dayText(0), probe)).toEqual({ kind: "found", offset: 0 });
    expect(asked).toEqual([0]);
  });

  it("says when the archive has not reached that day yet", async () => {
    const { probe } = archive();

    expect(await findDay(dayText(-1), probe)).toEqual({ kind: "after" });
  });

  it("says when the day is older than anything kept", async () => {
    const { probe } = archive(3);

    expect(await findDay(dayText(9), probe)).toEqual({ kind: "none" });
  });

  it("says so when the archive is empty", async () => {
    const empty = (): Promise<IssueArchiveSearch> => Promise.resolve({
      issues: [], has_more: false, next_offset: 0, counts: { nodes: 0, edges: 0, storylines: 0 }, semantics: "",
    });

    expect(await findDay(dayText(1), empty)).toEqual({ kind: "none" });
  });
});

describe("reading the day out", () => {
  const issue = (key: string, observed_at: string) => ({ key, title: `이슈 ${key}`, observed_at });
  const day = new Date(2026, 8, 22).toLocaleDateString("sv-SE");
  const at = (hour: number, minute = 0) => new Date(2026, 8, 22, hour, minute).toISOString();

  it("keeps only the chosen day out of what came back", () => {
    const rows = [issue("newer", new Date(2026, 8, 23, 1).toISOString()), issue("a", at(10)), issue("older", new Date(2026, 8, 21, 23).toISOString())];

    expect(issuesOfDay(rows, day).map(({ key }) => key)).toEqual(["a"]);
  });

  it("keeps reading while the last row is still that day or newer", () => {
    // 찾은 자리가 그날 시작보다 조금 앞서, 첫 쪽이 전부 다음 날일 수 있다. 그래도 이어서 받아야 한다.
    expect(dayHasMore([issue("newer", new Date(2026, 8, 23, 1).toISOString())], day, true)).toBe(true);
    expect(dayHasMore([issue("a", at(10))], day, true)).toBe(true);
    expect(dayHasMore([issue("older", new Date(2026, 8, 21, 23).toISOString())], day, true)).toBe(false);
    expect(dayHasMore([issue("a", at(10))], day, false)).toBe(false);
  });

  it("gathers the day into the hours it was recorded in", () => {
    const groups = byHour([issue("a", at(23, 10)), issue("b", at(23, 1)), issue("c", at(9))]);

    expect(groups.map((group) => group.issues.map(({ key }) => key))).toEqual([["a", "b"], ["c"]]);
    expect(groups[0].at).toBe(at(23, 10));
  });
});
