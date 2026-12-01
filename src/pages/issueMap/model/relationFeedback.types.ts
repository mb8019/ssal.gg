/** 관련 있음 · 관련 없음 · 내 의견 취소. 취소도 지워지지 않고 "취소됨"으로 남는다. */
export type RelationVerdict = "related" | "unrelated" | "withdrawn";

/** 서버는 두 키를 이름순으로 정렬해 저장한다. 고른 이슈가 source 쪽에 있다고 기대하면 안 된다. */
export type RelationFeedbackRow = {
  source: string;
  target: string;
  verdict: RelationVerdict;
  note: string;
  updated_at: string;
};

/** GET /api/issue-relation-feedback?source= */
export type RelationFeedbackList = {
  /** 저장할 때 X-CSRF-Token 헤더로 돌려보낸다. 세션 쿠키에 묶여 있다. */
  csrf_token: string;
  /** 같은 로그인(또는 같은 브라우저)으로 남긴 의견 중 이 이슈가 들어간 것. 최근 순 최대 100개. */
  feedback: RelationFeedbackRow[];
};

export type RelationFeedbackPayload = {
  source: string;
  target: string;
  verdict: RelationVerdict;
  note: string;
};

/** POST /api/issue-relation-feedback */
export type RelationFeedbackSaved = {
  status: string;
  feedback: RelationFeedbackRow[];
  /** 서버가 이 의견을 기사 점수나 지도 연결에 반영하지 않았다고 알려 준다. false일 때만 화면에서 그렇게 말한다. */
  affects_article_scores?: boolean;
  applied_to_graph?: boolean;
};
