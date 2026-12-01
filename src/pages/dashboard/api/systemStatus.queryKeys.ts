const rootKey = ["system-status"] as const;

export const systemStatusQueryKeys = {
  all: rootKey,
  health: [...rootKey, "health"] as const,
  database: [...rootKey, "database"] as const,
};
