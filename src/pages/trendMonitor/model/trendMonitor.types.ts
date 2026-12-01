export type SentimentLabel = "positive" | "negative";

export type TrendItem = {
  id: string;
  title: string;
  url: string;
  source_name: string;
  source_type: string;
  publisher: string;
  published_at: string;
  collected_at: string;
  label_status: string;
  sentiment_label: string;
  label_note: string;
};

/**
 * 기사 하나에 라벨을 다는 요청(POST /api/trend-label에 item_id).
 *
 * 서버는 이슈 하나(issue_id)에도 라벨을 달 수 있지만, 그 길은 모아 둔 30일치 기사 전부를 서로 한 쌍씩 견주어 이슈를
 * 다시 묶은 뒤에야 저장한다(trend_monitor.py의 label_issue → _build_issue_groups). 기사가 수천 건이면 몇 분이 걸려,
 * 누른 단추가 "저장 중…"에서 넘어가지 않았다. 기사 하나의 길(label_item)은 그 기사만 찾아 고친다.
 * 그래서 화면은 이슈의 기사마다 이 요청을 보낸다. 이슈 라벨은 원래도 이슈에 묶인 기사마다 같은 라벨을 다는 일이다.
 */
export type ItemLabelPayload = {
  item_id: string;
  label: SentimentLabel;
  note: string;
};

export type ItemLabelResult = {
  status: "ok";
  item: TrendItem;
};
