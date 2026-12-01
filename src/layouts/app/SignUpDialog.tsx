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

export const SignUpDialog = ({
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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);

  const clearError = () => setError(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!nickname.trim()) {
      setError(copy.auth.chooseNickname);
      return;
    }
    if (!email.trim()) {
      setError(copy.auth.enterEmail);
      return;
    }
    if (password.length < 8) {
      setError(copy.auth.shortPassword);
      return;
    }
    if (password !== passwordConfirm) {
      setError(copy.auth.passwordMismatch);
      return;
    }

    onSubmit(nickname);
    setNickname("");
    setEmail("");
    setPassword("");
    setPasswordConfirm("");
    setError(null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{copy.auth.signUp}</DialogTitle>
          <DialogDescription>{copy.auth.signUpNotice}</DialogDescription>
        </DialogHeader>

        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <div className="flex flex-col gap-2">
            <Label htmlFor="signup-nickname">{copy.auth.nickname}</Label>
            <Input
              id="signup-nickname"
              value={nickname}
              onChange={(event) => { setNickname(event.target.value); clearError(); }}
              placeholder={copy.auth.nicknamePlaceholder}
              autoComplete="username"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="signup-email">{copy.auth.email}</Label>
            <Input
              id="signup-email"
              type="email"
              value={email}
              onChange={(event) => { setEmail(event.target.value); clearError(); }}
              placeholder={copy.auth.emailPlaceholder}
              autoComplete="email"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="signup-password">{copy.auth.password}</Label>
            <Input
              id="signup-password"
              type="password"
              value={password}
              onChange={(event) => { setPassword(event.target.value); clearError(); }}
              autoComplete="new-password"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="signup-password-confirm">{copy.auth.confirmPassword}</Label>
            <Input
              id="signup-password-confirm"
              type="password"
              value={passwordConfirm}
              onChange={(event) => { setPasswordConfirm(event.target.value); clearError(); }}
              autoComplete="new-password"
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{copy.auth.cancel}</Button>
            <Button type="submit">{copy.auth.createAccount}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
