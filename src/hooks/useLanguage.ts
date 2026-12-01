import { useContext } from "react";

import { LanguageProviderContext } from "@/contexts/language.context";

export const useLanguage = () => {
  const context = useContext(LanguageProviderContext);

  if (!context) {
    throw new Error("useLanguage must be used within LanguageProvider.");
  }

  return context;
};
