import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Dumbbell, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button, Field, Input } from "@/components/ui";
import { PasswordChangeForm } from "@/components/PasswordChange";

interface AuthStatus {
  needsBootstrap: boolean;
  databaseInitialized: boolean;
  setupConfigured: boolean;
  setupInstructions: string;
  gymName: string;
}

export default function Login() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [needPasswordChange, setNeedPasswordChange] = useState(false);
  const [status, setStatus] = useState<AuthStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  useEffect(() => {
    if (user && !user.mustChangePassword) navigate("/", { replace: true });
  }, [user, navigate]);

  useEffect(() => {
    let alive = true;
    api<AuthStatus>("authStatus", {}, { public: true })
      .then((data) => {
        if (alive) setStatus(data);
      })
      .catch(() => {
        if (alive) setStatus(null);
      })
      .finally(() => {
        if (alive) setStatusLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const next = await login(email.trim(), password);
      if (next.mustChangePassword) {
        setNeedPasswordChange(true);
      } else {
        navigate("/", { replace: true });
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-ink">
      <div className="absolute inset-0 bg-glow" />
      <div className="absolute inset-0 bg-grid opacity-60" />
      <div className="relative mx-auto grid min-h-screen max-w-7xl lg:grid-cols-[1.05fr_1fr]">
        <section className="relative hidden flex-col justify-between overflow-hidden px-10 py-12 lg:flex">
          <div className="flex items-center gap-3">
            <img src="/logo.jpeg" alt="New Warriors Gym" className="h-12 w-12 rounded-2xl border border-line object-cover" />
            <div>
              <p className="font-display text-sm font-bold uppercase tracking-[0.2em] text-volt">New Warriors</p>
              <p className="text-[10px] uppercase tracking-[0.24em] text-mist-dim">Gym &amp; Fitness Zone</p>
            </div>
          </div>

          <div className="max-w-xl">
            <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-volt/20 bg-volt/5 px-3 py-1 text-[11px] font-medium text-volt">
              <Sparkles className="h-3.5 w-3.5" /> Front desk, without the paperwork
            </p>
            <h1 className="text-balance font-display text-5xl font-bold leading-[1.05] text-cream">
              Run the gym.
              <br />
              <span className="text-volt">Not the register.</span>
            </h1>
            <p className="mt-5 max-w-md text-sm leading-relaxed text-mist">
              Memberships, renewals, invoices, payments, expenses and WhatsApp reminders for New Warriors Gym &amp;
              Fitness Zone — all in one place, backed by your own Google Sheets workbook.
            </p>
            <div className="mt-8 grid max-w-lg grid-cols-3 gap-3">
              {[
                { icon: Dumbbell, label: "Memberships", value: "History kept" },
                { icon: ShieldCheck, label: "Security", value: "Role based" },
                { icon: Sparkles, label: "Billing", value: "Invoice ready" },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-line bg-panel/60 p-3.5 backdrop-blur">
                  <item.icon className="h-4 w-4 text-volt" />
                  <p className="mt-2 text-[11px] uppercase tracking-wider text-mist-dim">{item.label}</p>
                  <p className="text-xs font-medium text-cream">{item.value}</p>
                </div>
              ))}
            </div>
          </div>

          <p className="max-w-md text-[11px] leading-relaxed text-mist-dim">
            Unisex gym · Near GH, Main Road, Devathanappatti · 9876543210
            <br />
            Data stays in your Google account. No third-party database.
          </p>
        </section>

        <section className="flex items-center justify-center px-4 py-10 sm:px-8">
          <div className="w-full max-w-md">
            <div className="mb-6 flex items-center gap-3 lg:hidden">
              <img src="/logo.jpeg" alt="New Warriors Gym" className="h-11 w-11 rounded-xl border border-line object-cover" />
              <div>
                <p className="font-display text-sm font-bold uppercase tracking-[0.18em] text-volt">New Warriors</p>
                <p className="text-[10px] uppercase tracking-[0.2em] text-mist-dim">Gym &amp; Fitness Zone</p>
              </div>
            </div>

            <div className="animate-in-up rounded-3xl border border-line bg-panel/90 p-6 shadow-lift backdrop-blur-xl sm:p-8">
              {statusLoading ? (
                <div className="flex flex-col items-center gap-3 py-12 text-sm text-mist">
                  <span className="h-6 w-6 animate-spin rounded-full border-2 border-volt/30 border-t-volt" />
                  Connecting to the gym server…
                </div>
              ) : status?.needsBootstrap ? (
                <BootstrapForm status={status} />
              ) : needPasswordChange ? (
                <div>
                  <h2 className="font-display text-xl font-semibold text-cream">One last step</h2>
                  <p className="mb-5 mt-1 text-sm text-mist">Replace the temporary password with your own.</p>
                  <PasswordChangeForm onDone={() => navigate("/", { replace: true })} />
                </div>
              ) : (
                <>
                  <div className="mb-6">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-volt">Staff sign in</p>
                    <h2 className="mt-1 font-display text-2xl font-semibold text-cream">Welcome back</h2>
                    <p className="mt-1 text-sm text-mist">Use the account your gym owner created for you.</p>
                  </div>
                  <form onSubmit={submit} className="space-y-4">
                    <Field label="Email address" required>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mist-dim" />
                        <Input
                          type="email"
                          autoComplete="username"
                          placeholder="you@newwarriors.gym"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="pl-9"
                          required
                        />
                      </div>
                    </Field>
                    <Field label="Password" required>
                      <div className="relative">
                        <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mist-dim" />
                        <Input
                          type={showPassword ? "text" : "password"}
                          autoComplete="current-password"
                          placeholder="Your password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="pl-9 pr-10"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-mist-dim hover:text-cream"
                          aria-label={showPassword ? "Hide password" : "Show password"}
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </Field>
                    {error ? (
                      <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs leading-relaxed text-danger">
                        {error}
                      </p>
                    ) : null}
                    <Button type="submit" loading={busy} className="w-full" icon={<ArrowRight className="h-4 w-4" />}>
                      Sign in
                    </Button>
                  </form>
                  <div className="mt-5 flex items-start gap-2 rounded-xl border border-line bg-ink-soft p-3">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-volt" />
                    <p className="text-[11px] leading-relaxed text-mist">
                      Sessions expire automatically. Sign-in attempts and administrative actions are recorded in the audit log.
                    </p>
                  </div>
                </>
              )}
            </div>

            <p className="mt-5 text-center text-[11px] text-mist-dim">
              {status?.gymName || "New Warriors Gym & Fitness Zone"} · Powered by Google Apps Script &amp; Google Sheets
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

function BootstrapForm({ status }: { status: AuthStatus }) {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [setupToken, setSetupToken] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("The passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await api("bootstrap", { setupToken, fullName, email, password }, { public: true, timeoutMs: 90000 });
      const user = await login(email.trim(), password);
      if (user.mustChangePassword) {
        setError("The account was created but still requires a password change. Sign in with the same credentials.");
        return;
      }
      navigate("/", { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.code === "CONFIG_ERROR") {
        setError(err.message);
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="mb-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-volt">First-time setup</p>
        <h2 className="mt-1 font-display text-2xl font-semibold text-cream">Create the Super Admin</h2>
        <p className="mt-1 text-sm leading-relaxed text-mist">
          The workbook was inspected and prepared. Create the owner account to finish setup.
        </p>
      </div>

      {!status.setupConfigured ? (
        <div className="mb-4 rounded-xl border border-warn/30 bg-warn/10 p-3.5 text-xs leading-relaxed text-warn">
          <strong className="block">Add the setup token first</strong>
          {status.setupInstructions ||
            "In Apps Script open Project Settings → Script Properties, add SETUP_TOKEN with a long random value, deploy again, then reload this page."}
        </div>
      ) : null}

      <form onSubmit={submit} className="space-y-3.5">
        <Field label="Setup token" required hint="The SETUP_TOKEN value from Apps Script Script Properties.">
          <Input type="password" value={setupToken} onChange={(e) => setSetupToken(e.target.value)} required autoComplete="off" />
        </Field>
        <Field label="Owner name" required>
          <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full name" required />
        </Field>
        <Field label="Email address" required>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="owner@newwarriors.gym" required autoComplete="username" />
        </Field>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Password" required>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" />
          </Field>
          <Field label="Confirm" required>
            <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required autoComplete="new-password" />
          </Field>
        </div>
        <p className="text-[11px] leading-relaxed text-mist-dim">
          At least 10 characters with upper case, lower case, a number and a symbol. The setup token is removed from Script Properties once the account exists.
        </p>
        {error ? (
          <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs leading-relaxed text-danger">{error}</p>
        ) : null}
        <Button type="submit" loading={busy} disabled={!status.setupConfigured} className="w-full">
          Create owner account
        </Button>
      </form>
    </div>
  );
}
