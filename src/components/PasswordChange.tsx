import { useState } from "react";
import { KeyRound, ShieldCheck } from "lucide-react";
import { Button, Field, Input } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export function PasswordChangeForm({
  onDone,
  submitLabel = "Update password",
}: {
  onDone?: () => void;
  submitLabel?: string;
}) {
  const { completePasswordChange, user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (newPassword !== confirmPassword) {
      setError("The new passwords do not match.");
      return;
    }
    if (newPassword.length < 10) {
      setError("Use at least 10 characters.");
      return;
    }
    setSaving(true);
    try {
      await completePasswordChange(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      onDone?.();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex items-start gap-3 rounded-xl border border-volt/20 bg-volt/5 p-3">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-volt" />
        <p className="text-xs leading-relaxed text-mist">
          {user?.mustChangePassword
            ? "Your account is using a temporary password. Choose a private password before continuing."
            : "Use at least 10 characters with upper case, lower case, a number and a symbol. Do not reuse your email name."}
        </p>
      </div>
      <Field label="Current password" required>
        <Input
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          required
        />
      </Field>
      <Field label="New password" required>
        <Input
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          required
        />
      </Field>
      <Field label="Confirm new password" required>
        <Input
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
        />
      </Field>
      {error ? <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">{error}</p> : null}
      <Button type="submit" loading={saving} icon={<KeyRound className="h-4 w-4" />} className="w-full">
        {submitLabel}
      </Button>
    </form>
  );
}
