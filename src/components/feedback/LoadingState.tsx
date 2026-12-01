import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/hooks/useLanguage";

export const LoadingState = ({
  title,
  description,
}: {
  title: string;
  /** 데이터가 아니라 화면 코드를 기다릴 때처럼, 무엇을 기다리는지 다르게 적을 때 쓴다. */
  description?: string;
}) => {
  const { copy } = useLanguage();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description ?? copy.feedback.loadingData}</CardDescription>
      </CardHeader>
    </Card>
  );
};
