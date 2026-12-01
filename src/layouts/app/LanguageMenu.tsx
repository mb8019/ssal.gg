import { Languages } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLanguage } from "@/hooks/useLanguage";
import { isLanguage, languages, type Language } from "@/i18n/dictionary";

// 언어 이름은 늘 그 언어로 적는다. 지금 화면 글자를 못 읽는 사람도 자기 언어를 찾을 수 있어야 한다.
const LANGUAGE_NAMES: Record<Language, string> = {
  ko: "한국어",
  en: "English",
  ja: "日本語",
};

export const LanguageMenu = () => {
  const { language, setLanguage, copy } = useLanguage();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button type="button" variant="ghost" size="icon-sm" aria-label={copy.language.change} />}
      >
        <Languages aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{copy.language.label}</DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuRadioGroup value={language} onValueChange={(value) => {
          if (isLanguage(value)) setLanguage(value);
        }}>
          {languages.map((value) => (
            <DropdownMenuRadioItem key={value} value={value} closeOnClick>
              {LANGUAGE_NAMES[value]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
