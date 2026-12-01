import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/hooks/useLanguage";

export const LoginDialog = ({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (nickname: string) => void;
}) => {
  const { copy } = useLanguage();
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!nickname.trim()) {
      setError(copy.auth.enterNickname);
      return;
    }
    if (!password) {
      setError(copy.auth.enterPassword);
      return;
    }

    onSubmit(nickname);
    setNickname("");
    setPassword("");
    setError(null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{copy.auth.logIn}</DialogTitle>
          <DialogDescription>{copy.auth.loginNotice}</DialogDescription>
        </DialogHeader>

        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <div className="flex flex-col gap-2">
            <Label htmlFor="login-nickname">{copy.auth.nickname}</Label>
            <Input
              id="login-nickname"
              value={nickname}
              onChange={(event) => { setNickname(event.target.value); setError(null); }}
              placeholder={copy.auth.nicknamePlaceholder}
              autoComplete="username"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="login-password">{copy.auth.password}</Label>
            <Input
              id="login-password"
              type="password"
              value={password}
              onChange={(event) => { setPassword(event.target.value); setError(null); }}
              autoComplete="current-password"
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{copy.auth.cancel}</Button>
            <Button type="submit">{copy.auth.logIn}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
