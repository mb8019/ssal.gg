import { useId, useRef, useState } from "react";
import { Copy, Mail } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { BUG_CONTACT } from "@/config/audience";
import { useScreenCopy } from "@/hooks/useScreenCopy";

import { SUMMARY_PRESETS, supportCopy, type SummaryPreset } from "../i18n/support.copy";

// Keep the link short enough for mail handlers that do not accept long URLs.
const MAILTO_MAX_LENGTH = 1_800;

const CUSTOM = "custom";
type SummaryChoice = SummaryPreset | typeof CUSTOM;
// 목록 항목은 한 줄에 다 못 들어가면 줄을 바꾼다(글자를 크게 키운 휴대폰에서도 잘리지 않게).
const WRAP_ITEM = "[&>span:first-child]:shrink [&>span:first-child]:whitespace-normal";

const mailto = (fields: Record<string, string>) => (
  `mailto:${BUG_CONTACT}?${new URLSearchParams(fields).toString().replaceAll("+", "%20")}`
);

const SupportPage = () => {
  const words = useScreenCopy(supportCopy);
  const fieldId = useId();
  const draftField = useRef<HTMLTextAreaElement>(null);
  // 고른 것은 말이 아니라 키로 둔다. 언어를 바꾸면 초안도 그 언어로 바뀐다.
  const [choice, setChoice] = useState<SummaryChoice | null>(null);
  // 직접 입력한 글은 다른 항목을 골랐다가 돌아와도 남는다.
  const [custom, setCustom] = useState("");
  const [steps, setSteps] = useState("");
  const [expected, setExpected] = useState("");
  const [copyResult, setCopyResult] = useState<{ draft: string; copied: boolean } | null>(null);

  const summary = choice === CUSTOM ? custom : choice ? words.summaryPresets[choice] : "";
  const headline = summary.trim().replace(/\s+/g, " ");
  const subject = headline ? `SSAL.GG ${words.title} · ${headline}` : `SSAL.GG ${words.title}`;
  const body = [
    `${words.summary}\n${summary.trim()}`,
    `${words.steps}\n${steps.trim()}`,
    ...(expected.trim() ? [`${words.expected}\n${expected.trim()}`] : []),
  ].join("\n\n").trimEnd();
  const draft = `${words.subject}\n${subject}\n\n${body}`;
  const fullMailHref = mailto({ subject, body: body.replaceAll("\n", "\r\n") });
  const longDraft = fullMailHref.length > MAILTO_MAX_LENGTH;
  const mailHref = longDraft ? mailto({ subject }) : fullMailHref;

  const copyDraft = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(draft);
        setCopyResult({ draft, copied: true });
        return;
      }
    } catch {
      // If the browser blocks clipboard access, the draft remains selectable.
    }
    draftField.current?.focus();
    draftField.current?.select();
    setCopyResult({ draft, copied: false });
  };

  return (
    <>
      <title>{`${words.title} | SSAL.GG`}</title>
      <Card className="max-w-4xl">
        <CardHeader>
          <CardTitle className="text-xl font-bold tracking-tight sm:text-2xl">{words.title}</CardTitle>
          <CardDescription className="leading-relaxed">{words.description}</CardDescription>
          <p className="mt-2 flex flex-wrap gap-x-2 gap-y-1 text-sm">
            <span className="text-muted-foreground">{words.contact}</span>
            <span className="font-medium select-all wrap-anywhere">{BUG_CONTACT}</span>
          </p>
        </CardHeader>
        <CardContent className="mt-2 grid min-w-0 gap-6 border-t pt-4 lg:grid-cols-2">
          <div className="grid min-w-0 content-start gap-4">
            <div className="grid gap-2">
              <Label htmlFor={`${fieldId}-summary`}>{words.summary}</Label>
              <Select<SummaryChoice> value={choice} onValueChange={setChoice}>
                <SelectTrigger id={`${fieldId}-summary`} className="min-h-11 w-full">
                  <SelectValue>
                    {(value: SummaryChoice | null) => (
                      value === null ? words.summaryChoose
                        : value === CUSTOM ? words.summaryCustom
                          : words.summaryPresets[value]
                    )}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {SUMMARY_PRESETS.map((preset) => (
                    <SelectItem key={preset} value={preset} className={WRAP_ITEM}>{words.summaryPresets[preset]}</SelectItem>
                  ))}
                  <SelectSeparator />
                  <SelectItem value={CUSTOM} className={WRAP_ITEM}>{words.summaryCustom}</SelectItem>
                </SelectContent>
              </Select>
              {choice === CUSTOM && (
                <>
                  <Label htmlFor={`${fieldId}-summary-custom`} className="sr-only">{words.summaryCustomLabel}</Label>
                  <Input
                    id={`${fieldId}-summary-custom`}
                    value={custom}
                    maxLength={120}
                    placeholder={words.summaryPlaceholder}
                    onChange={(event) => setCustom(event.target.value)}
                  />
                </>
              )}
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`${fieldId}-steps`}>{words.steps}</Label>
              <Textarea
                id={`${fieldId}-steps`}
                value={steps}
                maxLength={600}
                placeholder={words.stepsPlaceholder}
                onChange={(event) => setSteps(event.target.value)}
                className="min-h-24"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`${fieldId}-expected`} className="flex-wrap">
                {words.expected}
                <span className="text-xs font-normal text-muted-foreground">{words.optional}</span>
              </Label>
              <Textarea
                id={`${fieldId}-expected`}
                value={expected}
                maxLength={240}
                onChange={(event) => setExpected(event.target.value)}
              />
            </div>
          </div>
          <div className="grid min-w-0 content-start gap-2 border-t pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
            <Label htmlFor={`${fieldId}-draft`}>{words.draft}</Label>
            <Textarea
              ref={draftField}
              id={`${fieldId}-draft`}
              value={draft}
              readOnly
              className="min-h-48 field-sizing-fixed resize-y bg-muted/25 leading-relaxed"
            />
            <div className="mt-1 flex flex-wrap gap-2">
              <Button type="button" variant="outline" className="min-h-11" onClick={() => void copyDraft()}>
                <Copy aria-hidden="true" />
                {words.copyDraft}
              </Button>
              <a
                href={mailHref}
                aria-describedby={longDraft ? `${fieldId}-long-draft` : undefined}
                className={buttonVariants({ className: "min-h-11" })}
              >
                <Mail aria-hidden="true" />
                {words.openMail}
              </a>
            </div>
            {longDraft && (
              <p id={`${fieldId}-long-draft`} className="text-sm text-muted-foreground">{words.longDraft}</p>
            )}
            <p role="status" className="text-sm text-muted-foreground">
              {copyResult?.draft === draft && (copyResult.copied ? words.copied : words.selectDraft)}
            </p>
          </div>
        </CardContent>
      </Card>
    </>
  );
};

export default SupportPage;
