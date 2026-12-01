import { describe, expect, it } from "vitest";

import { languages } from "@/i18n/dictionary";

import { DECISION_REASONS } from "../model/assessmentStatus";
import { liveTrendsCopy } from "./liveTrends.copy";

describe("live trends assessment copy", () => {
  it.each(languages)("%s puts every reason the server gives into plain words", (language) => {
    const said = DECISION_REASONS.map((reason) => liveTrendsCopy[language].assessment.reason(reason));

    // 이유가 서버 키 그대로 나오거나 두 이유가 같은 말이 되면, 왜 보류했는지 알 수 없다.
    expect(new Set(said).size).toBe(said.length);
    for (const [index, text] of said.entries()) {
      expect(text).not.toContain("_");
      expect(text).not.toBe(DECISION_REASONS[index]);
    }
  });

  it.each(languages)("%s still reads a reason it has no words for", (language) => {
    expect(liveTrendsCopy[language].assessment.reason("some_new_reason")).toBe("some new reason");
  });
});
