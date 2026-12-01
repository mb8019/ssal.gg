import { describe, expect, it } from "vitest";

import { evaluationDisplay } from "./evaluationDisplay";

/**
 * 백엔드의 tests/test_evaluation_display.py 사례를 옮겼다. 두 규칙이 어긋나면
 * 같은 기록이 Jinja 화면과 이 화면에서 다르게 보인다.
 */
describe("evaluationDisplay", () => {
  const withheldNames = (view: ReturnType<typeof evaluationDisplay>) => [...view.withheld].sort();

  it("withholds bias, logic and the information value built on them when only the headline was read", () => {
    const view = evaluationDisplay({ evidence_basis: "title_only", withheld_judgements: ["bias", "logic"] });

    expect(withheldNames(view)).toEqual(["bias", "information_value", "logic"]);
    expect(view.notice).toBe("withheld");
    expect(view.evidenceBasis).toBe("title_only");
  });

  it("never changes the result it was given", () => {
    const raw = {
      evidence_basis: "title_only" as const,
      withheld_judgements: ["bias", "logic"],
      missing_features: ["view_count"],
    };
    const before = JSON.parse(JSON.stringify(raw));

    evaluationDisplay(raw);

    expect(raw).toEqual(before);
  });

  it("withholds on the headline alone even without the server's marker", () => {
    const view = evaluationDisplay({ evidence_basis: "title_only" });

    expect(withheldNames(view)).toEqual(["bias", "information_value", "logic"]);
  });

  it("withholds an older record that only says the body was missing", () => {
    const view = evaluationDisplay({ missing_features: ["article_body_or_preview"] });

    expect(view.withheld.has("logic")).toBe(true);
    expect(view.evidenceBasis).toBeNull();
  });

  it("only caveats a preview, without withholding anything", () => {
    const view = evaluationDisplay({ evidence_basis: "preview" });

    expect(view.withheld.size).toBe(0);
    expect(view.notice).toBe("preview");
  });

  it("says nothing extra when the full article was read", () => {
    const view = evaluationDisplay({ evidence_basis: "body", withheld_judgements: [] });

    expect(view.withheld.size).toBe(0);
    expect(view.notice).toBeNull();
  });

  it("ignores a withheld marker on a score that does not need the article text", () => {
    const view = evaluationDisplay({ evidence_basis: "body", withheld_judgements: ["popularity"] });

    expect(view.withheld.size).toBe(0);
  });

  it("withholds nothing when nothing about the evidence was recorded", () => {
    const view = evaluationDisplay({});

    expect(view.withheld.size).toBe(0);
    expect(view.notice).toBeNull();
    expect(view.evidenceBasis).toBeNull();
  });
});
