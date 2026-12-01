import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";

import { ThemeProviderContext, type Theme } from "./theme.context";

const THEME_STORAGE_KEY = "ssal-theme";

export const ThemeProvider = ({ children }: PropsWithChildren) => {
  const [theme, setThemeState] = useState<Theme>(getStoredTheme);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const updateTheme = () => applyTheme(theme, mediaQuery.matches);

    updateTheme();

    if (theme !== "system") return;

    mediaQuery.addEventListener("change", updateTheme);
    return () => mediaQuery.removeEventListener("change", updateTheme);
  }, [theme]);

  const setTheme = useCallback((nextTheme: Theme) => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Theme selection still works for this session when storage is unavailable.
    }
    setThemeState(nextTheme);
  }, []);

  const value = useMemo(() => ({ theme, setTheme }), [setTheme, theme]);

  return (
    <ThemeProviderContext.Provider value={value}>
      {children}
    </ThemeProviderContext.Provider>
  );
};

const getStoredTheme = (): Theme => {
  try {
    const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isTheme(storedTheme)) return storedTheme;
  } catch {
    // Fall back to the system preference when storage is unavailable.
  }

  return "system";
};

const applyTheme = (theme: Theme, systemPrefersDark: boolean) => {
  const resolvedTheme = theme === "system"
    ? systemPrefersDark ? "dark" : "light"
    : theme;
  const root = window.document.documentElement;

  root.classList.remove("light", "dark");
  root.classList.add(resolvedTheme);
  root.style.colorScheme = resolvedTheme;
};

const isTheme = (value: string | null): value is Theme => (
  value === "dark" || value === "light" || value === "system"
);
