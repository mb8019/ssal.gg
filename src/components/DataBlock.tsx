import { cn } from "@/lib/utils";

export const DataBlock = ({
  label,
  value,
  className,
}: {
  label: string;
  value: string | number;
  className?: string;
}) => {
  // 이름표와 값 한 쌍이다. 제목(h4)으로 두면 화면 읽기 프로그램의 제목 목록이 "라벨 단 것", "남은 것" 같은
  // 숫자 이름표로 가득 차고 카드 제목 아래 단계를 건너뛴다.
  return (
    <dl className={cn("min-w-0 rounded-lg border bg-muted/50 p-3 sm:p-4", className)}>
      <dt className="text-xs font-medium tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-xl font-semibold tracking-tight tabular-nums wrap-anywhere">{value}</dd>
    </dl>
  );
};
