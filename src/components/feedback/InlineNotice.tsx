export const InlineNotice = ({
  error,
  message,
}: {
  error: string | null;
  message: string | null;
}) => {
  if (!error && !message) return null;

  return (
    <div
      role={error ? "alert" : "status"}
      className={`rounded-lg border px-4 py-3 text-sm ${error ? "border-destructive/30 bg-destructive/10 text-destructive" : "border-border bg-muted/40"}`}
    >
      {error || message}
    </div>
  );
};
