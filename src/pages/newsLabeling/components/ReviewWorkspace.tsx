import { useState, type FormEvent, type ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { labelName, newsLabelingCopy, type NewsLabelingCopy } from "../i18n/newsLabeling.copy";
import type { LabelPayload, NewsLabelDashboard, NewsSnapshot } from "../model/newsLabeling.types";
import { snapshotStatusVariant } from "../model/snapshotStatus";
import { RecentSnapshotsTable } from "./RecentSnapshotsTable";

export const ReviewWorkspace = ({
  snapshot,
  dashboard,
  recentSnapshots,
  saving,
  onSaveLabel,
  onSelectSnapshot,
}: {
  snapshot: NewsSnapshot | null;
  dashboard: NewsLabelDashboard;
  recentSnapshots: NewsSnapshot[];
  saving: boolean;
  onSaveLabel: (payload: LabelPayload) => Promise<void>;
  onSelectSnapshot: (snapshotId: string) => void;
}) => {
  const copy = useScreenCopy(newsLabelingCopy);

  // 가져온 기사가 하나도 없으면 "고른 스냅샷"·"라벨 입력"·"최근 스냅샷"이 모두 빈 카드였다. 무엇부터 할지 한 장으로 말한다.
  if (!snapshot && recentSnapshots.length === 0) {
    return (
      <div id="review-workspace" className="scroll-mt-20">
        <StartGuide copy={copy} />
      </div>
    );
  }

  return (
    <div id="review-workspace" className="scroll-mt-20 space-y-6">
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(360px,0.85fr)]">
        <SelectedSnapshot snapshot={snapshot} copy={copy} />
        {snapshot ? (
          <LabelForm
            key={`${snapshot.snapshot_id}-${snapshot.current_label.bias_label}-${snapshot.current_label.logic_label}`}
            snapshot={snapshot}
            dashboard={dashboard}
            copy={copy}
            saving={saving}
            onSave={onSaveLabel}
          />
        ) : <EmptyCard title={copy.form.title} description={copy.form.emptyDescription} />}
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-bold">{copy.table.title}</CardTitle>
          <CardDescription>{copy.table.description}</CardDescription>
        </CardHeader>
        <CardContent>
          {recentSnapshots.length ? (
            <RecentSnapshotsTable snapshots={recentSnapshots} selectedId={snapshot?.snapshot_id ?? null} onSelect={onSelectSnapshot} />
          ) : <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{copy.table.empty}</p>}
        </CardContent>
      </Card>
    </div>
  );
};

const StartGuide = ({ copy }: { copy: NewsLabelingCopy }) => (
  <Card>
    <CardHeader>
      <CardTitle className="text-xl font-bold">{copy.start.title}</CardTitle>
      <CardDescription>{copy.start.description}</CardDescription>
    </CardHeader>
    <CardContent>
      <ol className="flex flex-col gap-2.5">
        {copy.start.steps.map((step, index) => (
          <li key={step} className="flex items-start gap-3 text-sm">
            <span aria-hidden="true" className="shrink-0 text-xs font-semibold tabular-nums text-primary">
              {index + 1}
            </span>
            <span className="pt-0.5">{step}</span>
          </li>
        ))}
      </ol>
    </CardContent>
  </Card>
);

const SelectedSnapshot = ({ snapshot, copy }: { snapshot: NewsSnapshot | null; copy: NewsLabelingCopy }) => {
  const format = useLocaleFormat();
  if (!snapshot) return <EmptyCard title={copy.snapshot.title} description={copy.snapshot.emptyDescription} />;

  const status = snapshot.aggregate.gold_locked
    ? copy.status.goldLocked
    : snapshot.aggregate.review_required
      ? copy.status.needsReview
      : snapshot.aggregate.label_count
        ? copy.status.ready
        : copy.status.new;
  // 라벨 값은 서버가 주는 값이다. 아는 값은 우리 말로 옮기고, 비어 있으면 "라벨 없음"이라 적는다.
  const label = (value: string | null) => (value ? labelName(copy, value) : copy.unlabeled);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="text-xl font-bold">{copy.snapshot.title}</CardTitle>
            <CardDescription className="mt-1">{copy.snapshot.description}</CardDescription>
          </div>
          <Badge variant={snapshotStatusVariant(snapshot)}>{status}</Badge>
        </div>
      </CardHeader>
      <CardContent className="gap-6">
        <div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">{snapshot.publisher_name || snapshot.publisher_domain || copy.unknownSource}</Badge>
            <Badge variant="outline">{copy.snapshot.labels(snapshot.aggregate.label_count)}</Badge>
            {snapshot.author_name && <Badge variant="outline">{snapshot.author_name}</Badge>}
          </div>
          <h3 className="mt-3 text-xl font-bold leading-snug">{snapshot.title || snapshot.canonical_url}</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            {copy.snapshot.dates({ published: format.dateTime(snapshot.published_at), captured: format.dateTime(snapshot.fetched_at) })}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Fact label={copy.snapshot.searchResults} value={String(snapshot.features.search_result_count)} />
          <Fact label={copy.snapshot.comments} value={String(snapshot.features.comment_count)} />
          <Fact label={copy.snapshot.citations} value={String(snapshot.features.citation_count)} />
          <Fact label={copy.snapshot.headlineMatch} value={snapshot.features.headline_body_consistency == null ? "-" : `${Math.round(snapshot.features.headline_body_consistency * 100)}%`} />
        </div>

        <div>
          <h3 className="font-semibold">{copy.snapshot.excerptTitle}</h3>
          <div className="mt-2 border-s-2 py-1 ps-3 text-[15px] leading-7">
            <p>{snapshot.body_excerpt || snapshot.article_preview || copy.snapshot.noExcerpt}</p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {/* 원문 이동은 링크다. Base UI Button으로 감싸면 <a>에 role="button"이 붙어 보조기기가 버튼으로
                읽으므로, 진짜 링크로 두고 모양만 버튼에서 빌린다. */}
            {snapshot.source_url && <a href={snapshot.source_url} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>{copy.snapshot.openSource}</a>}
            {snapshot.canonical_url && <a href={snapshot.canonical_url} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "ghost", size: "sm" })}>{copy.snapshot.openInput}</a>}
          </div>
        </div>

        {snapshot.model_scores && (
          <div className="grid gap-4 sm:grid-cols-2">
            <ScorePanel title={copy.snapshot.ruleScores} rows={[
              [copy.snapshot.reliability, scoreValue(snapshot.model_scores.reliability_score, snapshot.model_scores.reliability_label, label)],
              [copy.snapshot.popularity, scoreValue(snapshot.model_scores.popularity_score, snapshot.model_scores.popularity_label, label)],
              [copy.snapshot.bias, scoreValue(snapshot.model_scores.bias_score, snapshot.model_scores.bias_label, label)],
              [copy.snapshot.logic, scoreValue(snapshot.model_scores.logic_score, snapshot.model_scores.logic_label, label)],
            ]} />
            <ScorePanel title={copy.snapshot.currentAggregate} rows={[
              [copy.snapshot.bias, label(snapshot.aggregate.bias_label)],
              [copy.snapshot.logic, label(snapshot.aggregate.logic_label)],
              [copy.snapshot.biasAgreement, formatAgreement(snapshot.aggregate.bias_agreement)],
              [copy.snapshot.logicAgreement, formatAgreement(snapshot.aggregate.logic_agreement)],
            ]} />
          </div>
        )}

        {snapshot.trained_prediction && (
          <ScorePanel title={copy.snapshot.baselinePredictions} rows={[
            [copy.snapshot.bias, label(snapshot.trained_prediction.bias.label)],
            [copy.snapshot.logic, label(snapshot.trained_prediction.logic.label)],
          ]} />
        )}
      </CardContent>
    </Card>
  );
};

const LabelForm = ({ snapshot, dashboard, copy, saving, onSave }: {
  snapshot: NewsSnapshot;
  dashboard: NewsLabelDashboard;
  copy: NewsLabelingCopy;
  saving: boolean;
  onSave: (payload: LabelPayload) => Promise<void>;
}) => {
  const current = snapshot.current_label;
  const [biasLabel, setBiasLabel] = useState(current.bias_label || snapshot.aggregate.bias_label || "");
  const [logicLabel, setLogicLabel] = useState(current.logic_label || snapshot.aggregate.logic_label || "");
  const [signals, setSignals] = useState<string[]>(current.checked_signals);
  const [note, setNote] = useState(current.note);
  const [biasConfidence, setBiasConfidence] = useState(String(current.bias_confidence ?? 0));
  const [logicConfidence, setLogicConfidence] = useState(String(current.logic_confidence ?? 0));
  const [gold, setGold] = useState(current.is_gold_label);
  const label = (value: string) => (value ? labelName(copy, value) : copy.unlabeled);

  const toggleSignal = (signal: string, checked: boolean) => {
    setSignals((currentSignals) => checked
      ? [...new Set([...currentSignals, signal])]
      : currentSignals.filter((item) => item !== signal));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!biasLabel || !logicLabel) return;
    try {
      await onSave({
        snapshot_id: snapshot.snapshot_id,
        bias_label: biasLabel,
        logic_label: logicLabel,
        checked_signals: signals,
        note,
        bias_confidence: Number(biasConfidence) || null,
        logic_confidence: Number(logicConfidence) || null,
        is_gold_label: gold,
      });
    } catch {
      // The page-level request state displays the API error.
    }
  };

  return (
    <Card className="xl:sticky xl:top-20">
      <CardHeader>
        <CardTitle className="text-xl font-bold">{copy.form.title}</CardTitle>
        <CardDescription>{copy.form.description}</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={handleSubmit}>
          {/* 라벨과 신호의 선택지는 서버가 정한 값이다. 아는 값은 우리 말로 옮긴다. */}
          <LabelRadioGroup legend={copy.form.biasLabel} name="bias-label" options={dashboard.bias_labels} value={biasLabel} onChange={setBiasLabel} label={label} />
          <LabelRadioGroup legend={copy.form.logicLabel} name="logic-label" options={dashboard.logic_labels} value={logicLabel} onChange={setLogicLabel} label={label} />
          <CheckGroup legend={copy.form.biasSignals} prefix="bias-signal" options={dashboard.bias_signal_options} selected={signals} onChange={toggleSignal} label={label} />
          <CheckGroup legend={copy.form.logicSignals} prefix="logic-signal" options={dashboard.logic_signal_options} selected={signals} onChange={toggleSignal} label={label} />

          <div className="space-y-2">
            <Label htmlFor="reviewer-note">{copy.form.note}</Label>
            <Textarea id="reviewer-note" className="min-h-16 resize-y" value={note} onChange={(event) => setNote(event.target.value)} placeholder={copy.form.notePlaceholder} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <ConfidenceSelect id="bias-confidence" label={copy.form.biasConfidence} notSet={copy.form.notSet} value={biasConfidence} onChange={setBiasConfidence} />
            <ConfidenceSelect id="logic-confidence" label={copy.form.logicConfidence} notSet={copy.form.notSet} value={logicConfidence} onChange={setLogicConfidence} />
          </div>

          <Label className="flex items-start gap-2 rounded-lg border p-3 font-normal has-data-checked:border-primary/30 has-data-checked:bg-primary/5" htmlFor="gold-label">
            <Checkbox id="gold-label" className="mt-0.5" checked={gold} onCheckedChange={setGold} />
            <span><span className="block font-medium">{copy.form.gold}</span><span className="block text-xs text-muted-foreground">{copy.form.goldNote}</span></span>
          </Label>

          <Button type="submit" className="w-full" disabled={saving || !biasLabel || !logicLabel}>{saving ? copy.form.saving : copy.form.save}</Button>
        </form>
      </CardContent>
    </Card>
  );
};

// 선택지를 한 줄에 하나씩 테두리 칸으로 세우면 라벨 입력 카드가 화면 두 장 가까이 됐다. 알약 모양으로 이어 둔다.
const LabelRadioGroup = ({ legend, name, options, value, onChange, label }: { legend: string; name: string; options: string[]; value: string; onChange: (value: string) => void; label: (value: string) => string }) => (
  <fieldset>
    <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
    <RadioGroup name={name} value={value} onValueChange={(nextValue) => onChange(nextValue ?? "")} className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const id = `${name}-${option}`;
        return <Label key={option} htmlFor={id} className="flex cursor-pointer items-center gap-2 rounded-sm border px-2.5 py-1 text-sm font-normal has-data-checked:border-primary has-data-checked:bg-primary/5"><RadioGroupItem id={id} value={option} />{label(option)}</Label>;
      })}
    </RadioGroup>
  </fieldset>
);

const CheckGroup = ({ legend, prefix, options, selected, onChange, label }: { legend: string; prefix: string; options: string[]; selected: string[]; onChange: (option: string, checked: boolean) => void; label: (value: string) => string }) => (
  <fieldset>
    <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
    <div className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const id = `${prefix}-${option}`;
        return <Label key={option} htmlFor={id} className="flex cursor-pointer items-center gap-2 rounded-sm border px-2.5 py-1 text-sm font-normal has-data-checked:border-primary/30 has-data-checked:bg-primary/5"><Checkbox id={id} checked={selected.includes(option)} onCheckedChange={(checked) => onChange(option, checked)} />{label(option)}</Label>;
      })}
    </div>
  </fieldset>
);

const ConfidenceSelect = ({ id, label, notSet, value, onChange }: { id: string; label: string; notSet: string; value: string; onChange: (value: string) => void }) => (
  <FormField label={label} htmlFor={id}>
    <Select value={value} onValueChange={(nextValue) => onChange(nextValue ?? "0")}>
      {/* 0은 "정하지 않음"이라는 뜻이다. 칸에도 목록과 같은 말을 적는다. */}
      <SelectTrigger id={id} className="w-full">
        <SelectValue>{(level: string) => (level === "0" ? notSet : level)}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="0">{notSet}</SelectItem>
        {[1, 2, 3, 4, 5].map((level) => <SelectItem key={level} value={String(level)}>{level}</SelectItem>)}
      </SelectContent>
    </Select>
  </FormField>
);

const Fact = ({ label, value }: { label: string; value: string }) => <div className="border-t py-2"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-semibold">{value}</p></div>;
const ScorePanel = ({ title, rows }: { title: string; rows: string[][] }) => <div className="rounded-lg border p-4"><h3 className="font-semibold">{title}</h3><dl className="mt-3 space-y-2 text-sm">{rows.map(([label, value]) => <div key={label} className="flex justify-between gap-3"><dt className="text-muted-foreground">{label}</dt><dd className="text-right font-medium">{value}</dd></div>)}</dl></div>;
const FormField = ({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) => <div className="space-y-2"><Label htmlFor={htmlFor}>{label}</Label>{children}</div>;
const EmptyCard = ({ title, description }: { title: string; description: string }) => <Card><CardHeader><CardTitle className="text-xl font-bold">{title}</CardTitle><CardDescription>{description}</CardDescription></CardHeader></Card>;
const formatAgreement = (value: number | null) => value == null ? "-" : `${Math.round(value * 100)}%`;
const scoreValue = (score: number | null, label: string | null, format: (value: string | null) => string) => `${score ?? "-"}${label ? ` · ${format(label)}` : ""}`;
