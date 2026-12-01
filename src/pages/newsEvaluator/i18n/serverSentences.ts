import type { Language } from "@/i18n/dictionary";
import { withParticle } from "@/i18n/korean";

/**
 * 평가기가 영어로 적어 보내는 문장(점수 칸의 요약, "채점이 눈여겨본 것")을 고른 언어로 옮긴 것.
 *
 * 서버(ssal/services/news_evaluator.py)는 이 문장들을 정해진 글 그대로 보낸다. 요약은 등급마다 하나씩(_bias_summary 등),
 * 눈여겨본 것은 조건마다 하나씩(_diagnostics, _apply_q_calibration, _apply_confidence_caution)이다. "지난번과 비교"의
 * 문장은 news_evaluation_history.py가 보내고, 그중 둘은 숫자가 들어가는 틀이라 아래 PATTERNS로 옮긴다. 문장이 글자 하나라도
 * 바뀌면 여기서 찾지 못해 영어 그대로 보이므로, 뜻이 틀리게 옮겨지는 일은 없다.
 * 영어 화면은 받은 문장을 그대로 쓴다.
 */
const ko: Readonly<Record<string, string>> = {
  // 점수 칸 요약
  "Subjective framing risk is high.": "주관적인 틀 짓기 위험이 커요.",
  "Some framing or emotive wording is present.": "틀 짓기나 감정적인 표현이 조금 있어요.",
  "The article looks mostly fact-centered.": "대체로 사실 중심의 기사로 보여요.",
  "Evidence and context look reasonably complete.": "근거와 맥락이 꽤 갖춰져 있어요.",
  "Some support exists, but context still looks thin.": "뒷받침은 조금 있지만 맥락이 아직 얇아요.",
  "Evidence or context looks too thin for a strong claim.": "강한 주장을 하기에는 근거나 맥락이 너무 얇아요.",
  "The score has enough text, source, metric, and metadata support to be fairly stable.":
    "본문·출처·지표·메타데이터가 충분해 점수가 꽤 안정적이에요.",
  "The score is usable, but more corroboration or article-body signals would improve stability.":
    "쓸 만한 점수지만, 교차 확인이나 본문 신호가 더 있으면 더 안정돼요.",
  "The score should be treated as provisional until more source, body, or metadata signals arrive.":
    "출처·본문·메타데이터 신호가 더 들어올 때까지 임시 점수로 봐 주세요.",
  "Reliable, supported, and worth tracking.": "믿을 만하고 뒷받침되어 지켜볼 가치가 있어요.",
  "Useful signal, but at least one evaluation axis still needs checking.":
    "쓸 만한 신호지만, 아직 확인이 필요한 평가 축이 하나 이상 있어요.",
  "Weak information value until trust or support signals improve.": "신뢰나 뒷받침 신호가 나아질 때까지 정보 가치는 약해요.",
  // 채점이 눈여겨본 것
  "Reliability and popularity are scored separately.": "신뢰도와 관심도는 따로 매겨요.",
  "This looks credible, but public attention still appears limited.": "믿을 만해 보이지만, 아직 관심은 적어 보여요.",
  "Attention is high, but trust signals are weak enough to warrant extra checking.":
    "관심은 높지만 신뢰 신호가 약해 한 번 더 확인해야 해요.",
  "Bias risk looks elevated. Framing or emotive wording may be steering interpretation.":
    "편향 위험이 높아 보여요. 틀 짓기나 감정적인 표현이 해석을 이끌고 있을 수 있어요.",
  "Bias risk looks relatively low. The article appears more fact-centered than opinion-led.":
    "편향 위험이 비교적 낮아요. 의견보다 사실 중심의 기사로 보여요.",
  "Logic support looks weak. Check whether evidence or context is missing in the original article.":
    "논리 뒷받침이 약해 보여요. 원문에 근거나 맥락이 빠졌는지 확인해 보세요.",
  "Logic support looks strong. Evidence and context signals are relatively complete.":
    "논리 뒷받침이 튼튼해 보여요. 근거와 맥락 신호가 비교적 갖춰져 있어요.",
  "Engagement heat is high relative to support signals, so virality should be treated cautiously.":
    "뒷받침 신호에 비해 반응이 뜨거워서, 퍼지는 기세는 조심해서 봐야 해요.",
  "Attention is spreading faster than corroboration signals, which can indicate early rumor dynamics.":
    "교차 확인보다 관심이 더 빨리 퍼지고 있어요. 초기 소문일 수 있어요.",
  "Title/body style risk is high: the headline may be carrying more claim than the article supports.":
    "제목·본문 표현 위험이 높아요. 제목이 본문이 뒷받침하는 것보다 더 세게 주장할 수 있어요.",
  "Headline-to-body alignment looks weak, which can indicate missing context or overstatement.":
    "제목과 본문이 잘 맞지 않아 보여요. 맥락이 빠졌거나 과장됐을 수 있어요.",
  "Independent source and related-article signals support this item.": "독립된 출처와 관련 기사 신호가 이 기사를 뒷받침해요.",
  "Popularity was estimated conservatively because view and search exposure signals were missing.":
    "조회수와 검색 노출 신호가 없어 관심도는 보수적으로 어림잡았어요.",
  "No citation signal was found, so both reliability and logic were scored more cautiously.":
    "인용 신호가 없어 신뢰도와 논리를 더 조심스럽게 매겼어요.",
  "Public attention was discounted because trust, logic, bias, or propagation gates are still weak.":
    "신뢰·논리·편향·확산 관문이 아직 약해서 대중의 관심을 깎아서 봤어요.",
  "Evaluation confidence is low because too many corroboration, metadata, or article-body signals are missing.":
    "교차 확인·메타데이터·본문 신호가 너무 많이 빠져서 평가 확신도가 낮아요.",
  "Source corroboration was discounted because related coverage is concentrated in too few independent sources.":
    "관련 보도가 너무 적은 독립 출처에 몰려 있어서 교차 확인 점수를 깎았어요.",
  "Related sources appear to disagree, so reliability and information value were discounted until the conflict is resolved.":
    "관련 출처들이 서로 엇갈려 보여서, 엇갈림이 풀릴 때까지 신뢰도와 정보 가치를 깎았어요.",
  "Evidence depends heavily on anonymous or unnamed sources, so the article needs stronger primary confirmation.":
    "근거가 익명이나 이름을 밝히지 않은 출처에 크게 기대고 있어서, 더 확실한 1차 확인이 필요해요.",
  "The claim is strong relative to the available evidence, so the score requires stronger corroboration before rising.":
    "가진 근거에 비해 주장이 세서, 점수가 오르려면 더 확실한 교차 확인이 필요해요.",
  "Q-calibration adjusted information value using accumulated outcomes for similar article states.":
    "비슷한 기사 상태에서 쌓인 결과로 정보 가치를 보정했어요.",
  "Q-learning skipped this observation because the input data quality was too low.":
    "입력 자료의 질이 너무 낮아서 이번 관찰은 학습에 쓰지 않았어요.",
  "Information value was cautiously discounted because evaluation confidence is not yet high.":
    "평가 확신도가 아직 높지 않아서 정보 가치를 조심스럽게 깎았어요.",
  // 지난번과 비교
  "New evaluation recorded.": "새 평가를 기록했어요.",
  "No delayed outcome yet because this is the first saved evaluation.": "처음 저장한 평가라 아직 뒤늦게 확인된 결과가 없어요.",
  "This URL did not have a prior saved evaluation.": "이 링크는 전에 저장한 평가가 없어요.",
  "No material score movement since the previous evaluation.": "지난번 평가 뒤로 점수가 크게 움직이지 않았어요.",
  "Evaluation confidence improved, so the score is more stable than before.": "평가 확신도가 올라 점수가 전보다 안정됐어요.",
  "Evaluation confidence dropped, so the score became more provisional.": "평가 확신도가 내려 점수가 더 임시적이 됐어요.",
  "Reliability signals improved.": "신뢰 신호가 나아졌어요.",
  "Reliability signals weakened.": "신뢰 신호가 약해졌어요.",
  "Logic and evidence support improved.": "논리와 근거의 뒷받침이 나아졌어요.",
  "Logic and evidence support weakened.": "논리와 근거의 뒷받침이 약해졌어요.",
  "Later independent evidence supports this article state.": "나중에 나온 독립된 근거가 이 기사 상태를 뒷받침해요.",
  "Later independent evidence weakens or contradicts this article state.": "나중에 나온 독립된 근거가 이 기사 상태를 약하게 하거나 반박해요.",
  "Later evidence remains mixed or inconclusive for this article state.": "나중에 나온 근거가 이 기사 상태에 대해 엇갈리거나 결론이 나지 않았어요.",
  "A later correction or retraction signal contradicts this article state.": "나중에 나온 정정이나 철회 신호가 이 기사 상태와 어긋나요.",
  "Later sources explicitly dispute or refute this article state.": "나중에 나온 출처들이 이 기사 상태를 대놓고 반박해요.",
  "Outcome was recorded for history but excluded from learning because no qualifying evidence update was found.":
    "기록에는 남겼지만, 조건에 맞는 새 근거가 없어 학습에는 쓰지 않았어요.",
};

const ja: Readonly<Record<string, string>> = {
  "Subjective framing risk is high.": "主観的な枠付けのおそれが高いです。",
  "Some framing or emotive wording is present.": "枠付けや感情的な表現がいくらか見られます。",
  "The article looks mostly fact-centered.": "おおむね事実中心の記事に見えます。",
  "Evidence and context look reasonably complete.": "根拠と文脈がかなりそろっています。",
  "Some support exists, but context still looks thin.": "裏づけはいくらかありますが、文脈はまだ薄いです。",
  "Evidence or context looks too thin for a strong claim.": "強い主張をするには根拠や文脈が薄すぎます。",
  "The score has enough text, source, metric, and metadata support to be fairly stable.":
    "本文・情報源・指標・メタデータが十分で、スコアはかなり安定しています。",
  "The score is usable, but more corroboration or article-body signals would improve stability.":
    "使えるスコアですが、裏づけや本文のシグナルが増えるとより安定します。",
  "The score should be treated as provisional until more source, body, or metadata signals arrive.":
    "情報源・本文・メタデータのシグナルが増えるまで、暫定のスコアとして見てください。",
  "Reliable, supported, and worth tracking.": "信頼でき、裏づけもあり、追う価値があります。",
  "Useful signal, but at least one evaluation axis still needs checking.":
    "有用なシグナルですが、まだ確認が必要な評価軸が一つ以上あります。",
  "Weak information value until trust or support signals improve.": "信頼や裏づけのシグナルが良くなるまで、情報価値は弱いです。",
  "Reliability and popularity are scored separately.": "信頼性と注目度は別々に採点します。",
  "This looks credible, but public attention still appears limited.": "信頼できそうですが、まだ注目は少ないようです。",
  "Attention is high, but trust signals are weak enough to warrant extra checking.":
    "注目は高いものの、信頼のシグナルが弱いため、もう一度確認が必要です。",
  "Bias risk looks elevated. Framing or emotive wording may be steering interpretation.":
    "偏りのおそれが高めです。枠付けや感情的な表現が解釈を誘導しているかもしれません。",
  "Bias risk looks relatively low. The article appears more fact-centered than opinion-led.":
    "偏りのおそれは比較的低いです。意見より事実を中心にした記事に見えます。",
  "Logic support looks weak. Check whether evidence or context is missing in the original article.":
    "論理の裏づけが弱そうです。原文で根拠や文脈が抜けていないか確認してください。",
  "Logic support looks strong. Evidence and context signals are relatively complete.":
    "論理の裏づけはしっかりしています。根拠と文脈のシグナルが比較的そろっています。",
  "Engagement heat is high relative to support signals, so virality should be treated cautiously.":
    "裏づけのシグナルに比べて反応が過熱しているため、拡散の勢いは慎重に見てください。",
  "Attention is spreading faster than corroboration signals, which can indicate early rumor dynamics.":
    "裏づけより早く注目が広がっています。初期のうわさの可能性があります。",
  "Title/body style risk is high: the headline may be carrying more claim than the article supports.":
    "見出しと本文の表現のおそれが高いです。見出しが本文の裏づけ以上に強く主張しているかもしれません。",
  "Headline-to-body alignment looks weak, which can indicate missing context or overstatement.":
    "見出しと本文の一致が弱く、文脈の欠落や誇張の可能性があります。",
  "Independent source and related-article signals support this item.": "独立した情報源と関連記事のシグナルがこの記事を裏づけています。",
  "Popularity was estimated conservatively because view and search exposure signals were missing.":
    "閲覧数と検索での露出のシグナルがないため、注目度は控えめに見積もりました。",
  "No citation signal was found, so both reliability and logic were scored more cautiously.":
    "引用のシグナルがないため、信頼性と論理はより慎重に採点しました。",
  "Public attention was discounted because trust, logic, bias, or propagation gates are still weak.":
    "信頼・論理・偏り・拡散の関門がまだ弱いため、世間の注目を割り引いて見ました。",
  "Evaluation confidence is low because too many corroboration, metadata, or article-body signals are missing.":
    "裏づけ・メタデータ・本文のシグナルが多く欠けているため、評価の確信度が低いです。",
  "Source corroboration was discounted because related coverage is concentrated in too few independent sources.":
    "関連報道が少数の独立した情報源に偏っているため、裏づけのスコアを割り引きました。",
  "Related sources appear to disagree, so reliability and information value were discounted until the conflict is resolved.":
    "関連する情報源の間で食い違いがあるため、解消するまで信頼性と情報価値を割り引きました。",
  "Evidence depends heavily on anonymous or unnamed sources, so the article needs stronger primary confirmation.":
    "根拠が匿名や名前を明かさない情報源に大きく頼っているため、より確かな一次確認が必要です。",
  "The claim is strong relative to the available evidence, so the score requires stronger corroboration before rising.":
    "手元の根拠に比べて主張が強いため、スコアが上がるにはより確かな裏づけが必要です。",
  "Q-calibration adjusted information value using accumulated outcomes for similar article states.":
    "似た記事の状態で積み重なった結果を使って、情報価値を補正しました。",
  "Q-learning skipped this observation because the input data quality was too low.":
    "入力データの質が低すぎるため、今回の観察は学習に使いませんでした。",
  "Information value was cautiously discounted because evaluation confidence is not yet high.":
    "評価の確信度がまだ高くないため、情報価値を慎重に割り引きました。",
  "New evaluation recorded.": "新しい評価を記録しました。",
  "No delayed outcome yet because this is the first saved evaluation.": "初めて保存した評価のため、後から確認された結果はまだありません。",
  "This URL did not have a prior saved evaluation.": "このリンクには以前に保存した評価がありません。",
  "No material score movement since the previous evaluation.": "前回の評価からスコアに大きな動きはありません。",
  "Evaluation confidence improved, so the score is more stable than before.": "評価の確信度が上がり、スコアが以前より安定しました。",
  "Evaluation confidence dropped, so the score became more provisional.": "評価の確信度が下がり、スコアがより暫定的になりました。",
  "Reliability signals improved.": "信頼のシグナルが良くなりました。",
  "Reliability signals weakened.": "信頼のシグナルが弱くなりました。",
  "Logic and evidence support improved.": "論理と根拠の裏づけが良くなりました。",
  "Logic and evidence support weakened.": "論理と根拠の裏づけが弱くなりました。",
  "Later independent evidence supports this article state.": "後から出た独立した根拠が、この記事の状態を裏づけています。",
  "Later independent evidence weakens or contradicts this article state.": "後から出た独立した根拠が、この記事の状態を弱めるか否定しています。",
  "Later evidence remains mixed or inconclusive for this article state.": "後から出た根拠は、この記事の状態について食い違うか結論が出ていません。",
  "A later correction or retraction signal contradicts this article state.": "後から出た訂正や撤回のシグナルが、この記事の状態と食い違っています。",
  "Later sources explicitly dispute or refute this article state.": "後から出た情報源が、この記事の状態にはっきり反論しています。",
  "Outcome was recorded for history but excluded from learning because no qualifying evidence update was found.":
    "記録には残しましたが、条件に合う新しい根拠がないため学習には使いませんでした。",
};

export const serverSentences: Record<Language, Readonly<Record<string, string>>> = { ko, en: {}, ja };

/** 숫자가 들어가는 틀 문장(news_evaluation_history.py). 정보 가치의 움직임과, 세부 항목 하나의 움직임이다. */
const INFORMATION_VALUE = /^Information value (up|down|unchanged) (\d+(?:\.\d+)?) points\.$/;
const BREAKDOWN_MOVE = /^(.+) (rose|fell) by (\d+(?:\.\d+)?) points\.$/;

type Patterns = {
  informationValue: (direction: string, points: string) => string;
  /** 서버가 세부 항목 이름을 영어로 적는다. 아는 이름만 옮기고, 모르는 이름이면 문장을 그대로 둔다. */
  parts: Readonly<Record<string, string>>;
  move: (part: string, up: boolean, points: string) => string;
};

const PATTERNS: Partial<Record<Language, Patterns>> = {
  ko: {
    informationValue: (direction, points) => (direction === "unchanged"
      ? "정보 가치는 그대로예요."
      : `정보 가치가 ${points}점 ${direction === "up" ? "올랐어요" : "내렸어요"}.`),
    parts: {
      "Verified public attention": "검증된 대중 관심",
      "Confidence caution adjustment": "확신도 조심 보정",
      "Source corroboration": "출처 교차 확인",
      "Evidence density": "근거 밀도",
    },
    move: (part, up, points) => `${withParticle(part, "이/가")} ${points}점 ${up ? "올랐어요" : "내렸어요"}.`,
  },
  ja: {
    informationValue: (direction, points) => (direction === "unchanged"
      ? "情報価値は変わっていません。"
      : `情報価値が${points}点${direction === "up" ? "上がりました" : "下がりました"}。`),
    parts: {
      "Verified public attention": "検証済みの世間の注目",
      "Confidence caution adjustment": "確信度の慎重補正",
      "Source corroboration": "情報源の裏づけ",
      "Evidence density": "根拠の密度",
    },
    move: (part, up, points) => `${part}が${points}点${up ? "上がりました" : "下がりました"}。`,
  },
};

/** 평가기가 보낸 문장 하나를 고른 언어로. 모르는 문장은 뜻이 틀리게 옮겨지지 않도록 받은 그대로 돌려준다. */
export const serverSentence = (language: Language, sentence: string) => {
  const words = serverSentences[language];
  if (Object.hasOwn(words, sentence)) return words[sentence];

  const patterns = PATTERNS[language];
  if (!patterns) return sentence;
  const value = INFORMATION_VALUE.exec(sentence);
  if (value) return patterns.informationValue(value[1], value[2]);
  const move = BREAKDOWN_MOVE.exec(sentence);
  if (move && Object.hasOwn(patterns.parts, move[1])) return patterns.move(patterns.parts[move[1]], move[2] === "rose", move[3]);
  return sentence;
};
