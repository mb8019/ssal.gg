import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const QuerySuggestions = ({
  title,
  description,
  queries,
  onSelect,
}: {
  title: string;
  description: string;
  queries: string[];
  onSelect: (query: string) => void;
}) => {
  if (queries.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl font-bold">{title}</CardTitle>
        <CardDescription className="mt-1">{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-2">
          {queries.map((query) => (
            <Button key={query} type="button" variant="outline" size="sm" onClick={() => onSelect(query)}>
              {query}
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
