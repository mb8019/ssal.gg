export type HistorySummaryItem = { label: string; value: string };

export type HistoryPhase = { number: string; title: string; text: string };

/** 본문 대부분은 그냥 글이고, 폴더 이름처럼 코드로 보여야 하는 조각만 따로 표시한다. */
export type HistoryBodyPart = string | { code: string };

export type HistoryEntry = {
  /**
   * ISO 날짜(YYYY-MM-DD). 언어와 무관하게 같은 값이다.
   *
   * 맨 처음의 구상처럼 날짜가 없는 시점은 빈 문자열이고, 그때는 whenLabel을 보여 준다.
   * 날짜와 이름을 나눠 두면 기계가 읽는 값은 그대로 두고 이름만 번역할 수 있다.
   */
  when: string;
  /** 날짜가 없는 시점의 이름. 언어마다 다르다. */
  whenLabel?: string;
  title: string;
  body: HistoryBodyPart[];
  tags: string[];
};

export type ProjectHistoryContent = {
  latest: {
    heading: string;
    description: string;
  };
  overview: {
    eyebrow: string;
    title: string;
    description: string;
    summary: HistorySummaryItem[];
  };
  phases: {
    title: string;
    description: string;
    /** 단계 목록의 이름. 스크린 리더가 이 목록을 무엇인지 알려 준다. */
    stepsLabel: string;
    steps: HistoryPhase[];
  };
  timeline: {
    /** 날짜별 기록 영역의 제목. 화면에는 보이지 않고 스크린 리더에만 읽힌다. */
    heading: string;
    /** 접어 둔 본문을 한꺼번에 펴고 접는 단추. */
    expandAll: string;
    collapseAll: string;
  };
  entries: HistoryEntry[];
};
