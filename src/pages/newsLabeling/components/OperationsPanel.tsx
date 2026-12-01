import { useState, type FormEvent, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLocaleFormat, type LocaleFormat } from "@/hooks/useLocaleFormat";
import { useScreenCopy } from "@/hooks/useScreenCopy";
import { titledKey, wordForKey } from "@/i18n/serverKeys";
import { cn } from "@/lib/utils";

import { newsLabelingCopy, type NewsLabelingCopy } from "../i18n/newsLabeling.copy";
import type { AuditEvent, Rater, RaterPayload } from "../model/newsLabeling.types";

const ROLES = ["owner", "annotator", "reviewer"] as const;

export const OperationsPanel = ({
  raters,
  auditEvents,
  savingRater,
  onSaveRater,
  onSelectSnapshot,
}: {
  raters: Rater[];
  auditEvents: AuditEvent[];
  savingRater: boolean;
  onSaveRater: (payload: RaterPayload) => Promise<void>;
  onSelectSnapshot: (snapshotId: string) => void;
}) => {
  const screen = useScreenCopy(newsLabelingCopy);
  const format = useLocaleFormat();

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <RaterWeights raters={raters} copy={screen} saving={savingRater} onSave={onSaveRater} />
      <AuditLog events={auditEvents} copy={screen} format={format} onSelectSnapshot={onSelectSnapshot} />
    </div>
  );
};

const RaterWeights = ({
  raters,
  copy,
  saving,
  onSave,
}: {
  raters: Rater[];
  copy: NewsLabelingCopy;
  saving: boolean;
  onSave: (payload: RaterPayload) => Promise<void>;
}) => {
  const [role, setRole] = useState("annotator");
  const [active, setActive] = useState(true);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const score = String(form.get("calibration_score") ?? "").trim();
    try {
      await onSave({
        rater_id: String(form.get("rater_id") ?? "").trim(),
        display_name: String(form.get("display_name") ?? "").trim(),
        role,
        calibration_score: score ? Number(score) : null,
        active,
      });
      formElement.reset();
      setRole("annotator");
      setActive(true);
    } catch {
      // The page-level request state displays the API error.
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl font-bold">{copy.raters.title}</CardTitle>
        <CardDescription>{copy.raters.description}</CardDescription>
      </CardHeader>
      <CardContent className="gap-5">
        <div>
          <p className="font-semibold">{copy.raters.listTitle}</p>
          {raters.length ? (
            <div className="mt-3 divide-y rounded-lg border">
              {raters.map((rater) => <RaterRow key={rater.rater_id} rater={rater} copy={copy} />)}
            </div>
          ) : <EmptyState>{copy.raters.empty}</EmptyState>}
        </div>

        {/* 평가자를 더하거나 바꾸는 일은 드물다. 늘 펼쳐 두면 입력 칸이 카드의 대부분을 차지해, 눌러서 편다. */}
        <Collapsible>
          <CollapsibleTrigger className={cn(buttonVariants({ variant: "outline", size: "sm" }), "group w-fit")}>
            {copy.raters.openForm}
            <ChevronDown aria-hidden="true" className="transition-transform group-data-[panel-open]:rotate-180" />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <form className="mt-3 space-y-4 rounded-lg border p-4" onSubmit={handleSubmit}>
              <div>
                <p className="font-semibold">{copy.raters.updateTitle}</p>
                <p className="text-sm text-muted-foreground">{copy.raters.updateDescription}</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label={copy.raters.id} htmlFor="rater-id">
                  <Input id="rater-id" name="rater_id" placeholder={copy.raters.idPlaceholder} required />
                </FormField>
                <FormField label={copy.raters.name} htmlFor="rater-name">
                  <Input id="rater-name" name="display_name" placeholder={copy.raters.namePlaceholder} required />
                </FormField>
                <FormField label={copy.raters.role} htmlFor="rater-role">
                  <Select value={role} onValueChange={(value) => setRole(value ?? "annotator")}>
                    {/* 값(annotator)이 아니라 목록에 보이는 이름(Annotator)을 칸에도 적는다. */}
                    <SelectTrigger id="rater-role" className="w-full">
                      <SelectValue>{(value: string) => copy.raters.roleName(value)}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {ROLES.map((value) => <SelectItem key={value} value={value}>{copy.raters.roleName(value)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </FormField>
                <FormField label={copy.raters.score} htmlFor="rater-score">
                  <Input id="rater-score" name="calibration_score" type="number" min="0" max="1" step="0.01" placeholder="0.80" />
                </FormField>
              </div>
              <Label className="flex items-center gap-2 font-normal" htmlFor="rater-active">
                <Checkbox id="rater-active" checked={active} onCheckedChange={setActive} />{copy.raters.active}
              </Label>
              <Button type="submit" disabled={saving}>{saving ? copy.raters.saving : copy.raters.save}</Button>
            </form>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  );
};

const RaterRow = ({ rater, copy }: { rater: Rater; copy: NewsLabelingCopy }) => (
  <div className="flex items-center justify-between gap-3 p-4">
    <div>
      <p className="font-medium">{rater.display_name || rater.rater_id}</p>
      <p className="text-xs text-muted-foreground">
        {rater.rater_id} · {copy.raters.facts({
          role: copy.raters.roleName(rater.role),
          labels: rater.label_count,
          gold: rater.gold_label_count,
        })}
      </p>
    </div>
    <div className="flex flex-wrap justify-end gap-2">
      {!rater.active && <Badge variant="outline">{copy.raters.inactive}</Badge>}
      <Badge variant="secondary">{copy.raters.weight(rater.calibration_score.toFixed(2))}</Badge>
    </div>
  </div>
);

const AuditLog = ({
  events,
  copy,
  format,
  onSelectSnapshot,
}: {
  events: AuditEvent[];
  copy: NewsLabelingCopy;
  format: LocaleFormat;
  onSelectSnapshot: (snapshotId: string) => void;
}) => (
  <Card>
    <CardHeader>
      <CardTitle className="text-xl font-bold">{copy.audit.title}</CardTitle>
      <CardDescription>{copy.audit.description}</CardDescription>
    </CardHeader>
    <CardContent>
      {events.length ? (
        <div className="divide-y rounded-lg border">
          {events.map((event) => (
            <div key={event.event_id} className="flex items-start justify-between gap-4 p-4">
              <div>
                {/* 이벤트 종류는 서버 값이다. 아는 종류는 우리 말로 옮기고, 모르는 종류는 읽을 수 있게만 다듬는다. */}
                <p className="font-medium">{wordForKey(copy.eventNames, event.event_type, titledKey)}</p>
                <p className="text-xs text-muted-foreground">
                  {event.title || event.current_state?.display_name || event.rater_id || copy.audit.systemEvent}
                </p>
                {event.snapshot_id && (
                  <Button
                    type="button"
                    variant="link"
                    size="xs"
                    className="mt-1 h-auto px-0"
                    onClick={() => onSelectSnapshot(event.snapshot_id!)}
                  >
                    {copy.audit.openSnapshot}
                  </Button>
                )}
              </div>
              <span className="shrink-0 text-xs text-muted-foreground" title={format.dateTime(event.logged_at)}>
                {format.relative(event.logged_at)}
              </span>
            </div>
          ))}
        </div>
      ) : <EmptyState>{copy.audit.empty}</EmptyState>}
    </CardContent>
  </Card>
);

const FormField = ({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) => (
  <div className="space-y-2"><Label htmlFor={htmlFor}>{label}</Label>{children}</div>
);
const EmptyState = ({ children }: { children: ReactNode }) => (
  <p className="mt-3 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{children}</p>
);