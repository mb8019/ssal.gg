import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/hooks/useLanguage";

export const ErrorState = ({
  title,
  message,
  onRetry = () => window.location.reload(),
}: {
  title: string;
  message: string | null;
  onRetry?: () => void;
}) => {
  const { copy } = useLanguage();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{copy.feedback.unableToLoad(title)}</CardTitle>
        <CardDescription>{message || copy.feedback.missingData}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button type="button" onClick={onRetry}>{copy.feedback.retry}</Button>
      </CardContent>
    </Card>
  );
};
