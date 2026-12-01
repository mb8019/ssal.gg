import { useState, type FormEvent } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { useLocaleFormat, type LocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { useRelationFeedback } from "../hooks/useRelationFeedback";
import { LINK_CHECK_ID } from "../model/anchors";
import { issueMapCopy, type IssueMapCopy } from "../i18n/issueMap.copy";
import type { IssueMapEdge, IssueMapNode } from "../model/issueMap.types";
import type { RelationFeedbackRow, RelationFeedbackSaved, RelationVerdict } from "../model/relationFeedback.types";
import { NOTE_MAX_LENGTH, countLinks, findIssues, linkedIssues, linksBetween, opinionFor } from "../model/relationPairs";

// 고르기 목록에 한 번에 보여 줄 이슈 수. 더 있으면 제목을 더 입력해 좁히게 한다.
const PICKER_LIMIT = 8;
// 서버가 돌려주는 내 답 목록의 최대 개수.
const OPINION_LIST_LIMIT = 100;

type Choice = "related" | "unrelated" | "";
type Draft = { targetKey: string | null; verdict: Choice; note: string };
const EMPTY_DRAFT: Draft = { targetKey: null, verdict: "", note: "" };

// 서버는 두 키를 정렬해 저장하므로, 고른 이슈의 반대편을 매번 계산한다.
const otherEnd = (row: RelationFeedbackRow, key: string) => (row.source === key ? row.target : row.source);

const savedMessage = (verdict: RelationVerdict, result: RelationFeedbackSaved, copy: IssueMapCopy) => {
  const done = verdict === "withdrawn" ? copy.feedback.withdrawn : copy.feedback.saved;

  // 서버가 반영하지 않았다고 분명히 알려 줄 때만 그렇게 말한다.
  return result.affects_article_scores === false && result.applied_to_graph === false
    ? `${done}${copy.feedback.serverConfirmed}`
    : done;
};

export const RelationFeedback = ({
  nodes,
  edges,
  nodesByKey,
  initialIssueKey = null,
}: {
  nodes: IssueMapNode[];
  edges: IssueMapEdge[];
  nodesByKey: Map<string, IssueMapNode>;
  /** 처음부터 골라 둘 이슈. 바꾸려면 key를 바꿔 새로 그린다. */
  initialIssueKey?: string | null;
}) => {
  const screen = useScreenCopy(issueMapCopy);
  const format = useLocaleFormat();
  const feedback = useRelationFeedback(initialIssueKey);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);

  if (nodes.length < 2) return null;

  const { issueKey } = feedback;
  const titleOf = (key: string) => nodesByKey.get(key)?.title || key;

  const chooseIssue = (key: string | null) => {
    feedback.choose(key);
    setDraft(EMPTY_DRAFT);
  };
  const chooseTarget = (targetKey: string | null) => {
    feedback.resetSaveState();
    setDraft({ ...EMPTY_DRAFT, targetKey });
  };
  const send = async (target: string, verdict: RelationVerdict, note: string) => {
    if (!issueKey) return;
    try {
      await feedback.save({ source: issueKey, target, verdict, note });
    } catch {
      // 오류는 saveError로 한 번만 보여 준다.
    }
  };

  // 취소는 아래 목록에서 다른 쌍에도 누를 수 있다. 결과 문구는 누른 자리 가까이에 보여 준다.
  const { lastPayload } = feedback;
  const fromList = lastPayload?.verdict === "withdrawn";
  const outcome = lastPayload && feedback.saved
    ? savedMessage(lastPayload.verdict, feedback.saved, screen)
    : null;
  const fromThisForm = !fromList && lastPayload?.source === issueKey && lastPayload?.target === draft.targetKey;

  const { linked, outside } = issueKey ? linkedIssues(edges, nodesByKey, issueKey) : { linked: [], outside: 0 };
  const pairTypes = issueKey && draft.targetKey
    ? [...new Set(linksBetween(edges, issueKey, draft.targetKey).map((edge) => edge.relation_type))]
    : [];
  const opinion = issueKey && draft.targetKey ? opinionFor(feedback.opinions, issueKey, draft.targetKey) : null;

  return (
    <Card id={LINK_CHECK_ID} tabIndex={-1} className="scroll-mt-20 outline-none">
      <CardHeader>
        <CardTitle className="text-xl font-bold">{screen.feedback.title}</CardTitle>
        <CardDescription className="mt-1">{screen.feedback.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <section aria-label={screen.feedback.pickIssue} className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">{screen.feedback.pickIssue}</h3>
          {issueKey
            ? <Chosen title={titleOf(issueKey)} copy={screen} onChange={() => chooseIssue(null)} />
            : (
              <IssuePicker
                label={screen.feedback.findIssue}
                nodes={nodes}
                copy={screen}
                linkCounts={countLinks(edges)}
                onPick={chooseIssue}
              />
            )}
        </section>

        {issueKey && (
          <section aria-label={screen.feedback.pickOther} className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">{screen.feedback.pickOther}</h3>
            {draft.targetKey ? (
              <Chosen title={titleOf(draft.targetKey)} copy={screen} onChange={() => chooseTarget(null)} />
            ) : (
              <>
                <p className="text-xs font-medium text-muted-foreground">{screen.feedback.linkedOnMap}</p>
                {linked.length > 0 ? (
                  <ul className="divide-y rounded-lg border">
                    {linked.map(({ node, relationTypes, confidence }) => {
                      const title = node.title || node.issue_key;
                      return (
                        <li key={node.issue_key} className="flex items-start justify-between gap-3 p-2.5">
                          <div className="min-w-0">
                            <p className="line-clamp-2 text-sm">{title}</p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              {relationTypes.map((type) => (
                                <Badge key={type} variant="secondary">{screen.relation(type)}</Badge>
                              ))}
                              <span className="text-xs text-muted-foreground">
                                {screen.feedback.score(confidence)}
                              </span>
                            </div>
                          </div>
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            className="shrink-0"
                            aria-label={screen.feedback.compareWith(title)}
                            onClick={() => chooseTarget(node.issue_key)}
                          >
                            {screen.feedback.compare}
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">{screen.feedback.nothingLinked}</p>
                )}
                {outside > 0 && (
                  <p className="text-xs text-muted-foreground">{screen.feedback.outsideSlice(outside)}</p>
                )}
                <p className="mt-2 text-xs font-medium text-muted-foreground">{screen.feedback.orUnlinked}</p>
                <IssuePicker
                  label={screen.feedback.findOther}
                  nodes={nodes}
                  copy={screen}
                  exclude={issueKey}
                  listWhenEmpty={false}
                  onPick={chooseTarget}
                />
              </>
            )}
          </section>
        )}

        {issueKey && draft.targetKey && (
          <PairForm
            copy={screen}
            format={format}
            pairTypes={pairTypes}
            opinion={opinion}
            draft={draft}
            onDraft={setDraft}
            canSave={feedback.canSave}
            saving={feedback.saving}
            error={fromThisForm ? feedback.saveError : null}
            outcome={fromThisForm ? outcome : null}
            onSubmit={() => {
              if (draft.targetKey && draft.verdict) void send(draft.targetKey, draft.verdict, draft.note.trim());
            }}
          />
        )}

        {issueKey && (
          <OpinionList
            copy={screen}
            format={format}
            issueKey={issueKey}
            opinions={feedback.opinions}
            titleOf={titleOf}
            loading={feedback.loadingOpinions}
            error={feedback.opinionsError}
            onRetry={feedback.retryOpinions}
            canSave={feedback.canSave}
            saving={feedback.saving}
            saveError={fromList ? feedback.saveError : null}
            outcome={fromList ? outcome : null}
            onEdit={(row) => {
              feedback.resetSaveState();
              setDraft({
                targetKey: otherEnd(row, issueKey),
                verdict: row.verdict === "withdrawn" ? "" : row.verdict,
                note: row.note,
              });
            }}
            onWithdraw={(row) => void send(otherEnd(row, issueKey), "withdrawn", row.note)}
          />
        )}
      </CardContent>
    </Card>
  );
};

const Chosen = ({ title, copy, onChange }: { title: string; copy: IssueMapCopy; onChange: () => void }) => (
  <div className="flex items-start justify-between gap-3 rounded-lg border bg-muted/20 p-3">
    <p className="min-w-0 text-sm font-medium leading-5">{title}</p>
    <Button
      type="button"
      size="xs"
      variant="outline"
      className="shrink-0"
      aria-label={copy.feedback.change(title)}
      onClick={onChange}
    >
      {copy.feedback.changeLabel}
    </Button>
  </div>
);

const IssuePicker = ({
  label,
  nodes,
  copy,
  exclude = null,
  listWhenEmpty = true,
  linkCounts,
  onPick,
}: {
  label: string;
  nodes: IssueMapNode[];
  copy: IssueMapCopy;
  exclude?: string | null;
  listWhenEmpty?: boolean;
  /** 주면 제목 아래에 지도에서 이어진 이슈 수를 적는다. 지도 이슈 절반 이상이 연결이 없어서, 고를 때 보여야 한다. */
  linkCounts?: Map<string, number>;
  onPick: (key: string) => void;
}) => {
  const [query, setQuery] = useState("");
  const { shown, total } = findIssues(nodes, query, { exclude, limit: PICKER_LIMIT });
  const visible = listWhenEmpty || query.trim().length > 0;

  return (
    <div className="flex flex-col gap-2">
      <Input
        type="search"
        aria-label={label}
        placeholder={label}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {visible && shown.length === 0 && (
        <p className="text-sm text-muted-foreground">{copy.feedback.noIssueMatch}</p>
      )}
      {visible && shown.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {shown.map((node) => {
            const title = node.title || node.issue_key;
            return (
              <li key={node.issue_key} className="flex items-center justify-between gap-3 px-2.5 py-2">
                {/* 넓은 화면에서는 제목과 이어진 수를 한 줄에 둔다. 한 줄에 두 줄씩 쓰면 여덟 개가 화면 반을 차지했다. */}
                <div className="min-w-0 sm:flex sm:items-baseline sm:gap-2">
                  <p className="line-clamp-2 min-w-0 text-sm sm:line-clamp-1" title={title}>{title}</p>
                  {linkCounts && (
                    <p className="mt-0.5 shrink-0 text-xs text-muted-foreground sm:mt-0">
                      {copy.feedback.linkCount(linkCounts.get(node.issue_key) ?? 0)}
                    </p>
                  )}
                </div>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  className="shrink-0"
                  aria-label={copy.feedback.choose(title)}
                  onClick={() => onPick(node.issue_key)}
                >
                  {copy.feedback.chooseLabel}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {visible && total > shown.length && (
        <p className="text-xs text-muted-foreground">
          {copy.feedback.showingOf({ shown: shown.length, total })}
        </p>
      )}
    </div>
  );
};

const PairForm = ({
  copy,
  format,
  pairTypes,
  opinion,
  draft,
  onDraft,
  canSave,
  saving,
  error,
  outcome,
  onSubmit,
}: {
  copy: IssueMapCopy;
  format: LocaleFormat;
  pairTypes: string[];
  opinion: RelationFeedbackRow | null;
  draft: Draft;
  onDraft: (draft: Draft) => void;
  canSave: boolean;
  saving: boolean;
  error: string | null;
  outcome: string | null;
  onSubmit: () => void;
}) => {
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <form
      aria-label={copy.feedback.question}
      className="flex flex-col gap-4 rounded-lg border p-3 sm:p-4"
      onSubmit={handleSubmit}
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">{copy.feedback.question}</legend>
        <p className="text-sm text-muted-foreground">
          {pairTypes.length > 0
            ? copy.feedback.linkedBy(pairTypes.map((type) => copy.relation(type)))
            : copy.feedback.notLinked}
          {opinion && copy.feedback.answerSoFar({
            verdict: copy.feedback.verdict[opinion.verdict],
            time: format.relative(opinion.updated_at),
          })}
        </p>
        <RadioGroup
          name="relation-verdict"
          value={draft.verdict}
          onValueChange={(next) => onDraft({ ...draft, verdict: next === "related" || next === "unrelated" ? next : "" })}
          className="gap-2 sm:grid-cols-2"
        >
          {(["related", "unrelated"] as const).map((value) => {
            const id = `relation-verdict-${value}`;
            return (
              <Label
                key={value}
                htmlFor={id}
                className="flex cursor-pointer items-center gap-2 rounded-lg border p-3 font-normal has-data-checked:border-primary has-data-checked:bg-primary/5"
              >
                <RadioGroupItem id={id} value={value} />
                {copy.feedback.verdict[value]}
              </Label>
            );
          })}
        </RadioGroup>
      </fieldset>

      <div className="flex flex-col gap-2">
        <Label htmlFor="relation-note">{copy.feedback.why}</Label>
        <Textarea
          id="relation-note"
          className="min-h-20 resize-y"
          maxLength={NOTE_MAX_LENGTH}
          value={draft.note}
          onChange={(event) => onDraft({ ...draft, note: event.target.value })}
          placeholder={copy.feedback.whyPlaceholder}
        />
        <p className="text-xs text-muted-foreground">{draft.note.length} / {NOTE_MAX_LENGTH}</p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button type="submit" className="w-fit" disabled={!canSave || saving || !draft.verdict}>
          {saving ? copy.feedback.saving : copy.feedback.save}
        </Button>
        {!canSave && <p className="text-xs text-muted-foreground">{copy.feedback.savingOff}</p>}
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {outcome && <p role="status" className="text-sm text-muted-foreground">{outcome}</p>}
    </form>
  );
};

const OpinionList = ({
  copy,
  format,
  issueKey,
  opinions,
  titleOf,
  loading,
  error,
  onRetry,
  canSave,
  saving,
  saveError,
  outcome,
  onEdit,
  onWithdraw,
}: {
  copy: IssueMapCopy;
  format: LocaleFormat;
  issueKey: string;
  opinions: RelationFeedbackRow[];
  titleOf: (key: string) => string;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  /** 취소도 저장이다. 토큰을 받기 전이나 새 토큰을 받는 중에는 누를 수 없다. */
  canSave: boolean;
  saving: boolean;
  saveError: string | null;
  outcome: string | null;
  onEdit: (row: RelationFeedbackRow) => void;
  onWithdraw: (row: RelationFeedbackRow) => void;
}) => (
  <section aria-label={copy.feedback.answersTitle} className="flex flex-col gap-2">
    <h3 className="text-sm font-semibold">{copy.feedback.answersTitle}</h3>
    <p className="text-xs text-muted-foreground">{copy.feedback.answersNote}</p>

    {loading && <p className="text-sm text-muted-foreground">{copy.feedback.loadingAnswers}</p>}
    {error && (
      <div className="flex flex-wrap items-center gap-2">
        <p role="alert" className="text-sm text-destructive">{error}</p>
        <Button type="button" size="xs" variant="outline" onClick={onRetry}>{copy.feedback.tryAgain}</Button>
      </div>
    )}
    {!loading && !error && opinions.length === 0 && (
      <p className="text-sm text-muted-foreground">{copy.feedback.noAnswers}</p>
    )}

    {opinions.length > 0 && (
      <ul className="divide-y rounded-lg border">
        {opinions.map((row) => {
          const title = titleOf(otherEnd(row, issueKey));
          return (
            <li
              key={`${row.source}|${row.target}`}
              className="flex flex-col gap-2 p-3 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="min-w-0">
                <p className="line-clamp-2 text-sm">{title}</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <Badge variant={row.verdict === "withdrawn" ? "outline" : "secondary"}>
                    {copy.feedback.verdict[row.verdict]}
                  </Badge>
                  <span className="text-xs text-muted-foreground" title={format.dateTime(row.updated_at)}>
                    {format.relative(row.updated_at)}
                  </span>
                </div>
                {row.note && <p className="mt-1 text-xs text-muted-foreground">{row.note}</p>}
              </div>
              <div className="flex shrink-0 gap-2">
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  aria-label={copy.feedback.editAnswer(title)}
                  onClick={() => onEdit(row)}
                >
                  {copy.feedback.edit}
                </Button>
                {row.verdict !== "withdrawn" && (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={!canSave || saving}
                    aria-label={copy.feedback.withdrawAnswer(title)}
                    onClick={() => onWithdraw(row)}
                  >
                    {copy.feedback.withdraw}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    )}
    {opinions.length >= OPINION_LIST_LIMIT && (
      <p className="text-xs text-muted-foreground">{copy.feedback.answerLimit(OPINION_LIST_LIMIT)}</p>
    )}
    {/* 취소 버튼이 잠긴 까닭을 적는다. 예전에는 눌러도 아무 말 없이 그대로였다. */}
    {!canSave && opinions.some((row) => row.verdict !== "withdrawn") && (
      <p className="text-xs text-muted-foreground">{copy.feedback.savingOff}</p>
    )}
    {saveError && <p role="alert" className="text-sm text-destructive">{saveError}</p>}
    {outcome && <p role="status" className="text-sm text-muted-foreground">{outcome}</p>}
  </section>
);
