import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCheck,
  ExternalLink,
  MessageCircle,
  RefreshCw,
  Send,
  Settings2,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import type { ReminderCandidate, WhatsAppStatus } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  SearchInput,
  Select,
  StatCard,
  Switch,
  Tabs,
  Textarea,
  useToast,
} from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useDebouncedValue } from "@/lib/hooks";
import { formatDate, formatDateTime, money } from "@/lib/utils";

interface CandidatesResponse {
  items: ReminderCandidate[];
  counts: { expiry: number; payment: number; due: number; noConsent: number };
  whatsapp: { mode: string; configured: boolean; requireConsent: boolean };
}

interface OpenedReminder {
  logId: string;
  memberName: string;
  waLink: string;
}

export default function WhatsAppReminders() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { isSuperAdmin } = useAuth();
  const [type, setType] = useState<"all" | "Expiry" | "Payment">("all");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [includeContacted, setIncludeContacted] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);
  const [opened, setOpened] = useState<OpenedReminder | null>(null);
  const [busyId, setBusyId] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [running, setRunning] = useState(false);

  const statusQuery = useQuery({
    queryKey: ["whatsapp", "status"],
    queryFn: () => api<WhatsAppStatus>("getWhatsAppStatus"),
  });
  const candidatesQuery = useQuery({
    queryKey: ["whatsapp", "candidates", { type, debouncedSearch, includeContacted }],
    queryFn: () =>
      api<CandidatesResponse>("getReminderCandidates", {
        type: type === "all" ? "" : type,
        search: debouncedSearch,
        includeContacted,
      }),
  });

  const status = statusQuery.data;
  const candidates = candidatesQuery.data?.items || [];

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["whatsapp"] }),
      queryClient.invalidateQueries({ queryKey: ["reminder-logs"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
    ]);
  };

  const openReminder = async (candidate: ReminderCandidate) => {
    if (!candidate.phone) {
      toast.error("This member has no WhatsApp number.");
      return;
    }
    setBusyId(candidate.memberId + candidate.type);
    const win = window.open("", "_blank");
    try {
      const result = await api<{ logId: string; waLink: string }>("sendManualWhatsAppLink", {
        memberId: candidate.memberId,
        reminderType: candidate.type,
        invoiceNumber: candidate.invoiceNumber || undefined,
      });
      if (win) {
        win.location.href = result.waLink;
      } else {
        window.open(result.waLink, "_blank", "noopener,noreferrer");
      }
      setOpened({ logId: result.logId, memberName: candidate.memberName, waLink: result.waLink });
      await queryClient.invalidateQueries({ queryKey: ["whatsapp", "candidates"] });
    } catch (err) {
      win?.close();
      toast.error(errorMessage(err));
    } finally {
      setBusyId("");
    }
  };

  const confirmSent = async (logId: string) => {
    setConfirming(true);
    try {
      await api("confirmManualReminder", { logId });
      toast.success("Reminder marked as sent. This is your confirmation, not an API delivery receipt.");
      setOpened(null);
      await refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setConfirming(false);
    }
  };

  const runScheduler = async () => {
    setRunning(true);
    try {
      const result = await api<Record<string, unknown>>("processScheduledReminders", { force: true }, { timeoutMs: 120_000 });
      if (result.skipped) {
        toast.error(String(result.reason || "Automatic reminders did not run."));
      } else {
        toast.success("Automatic reminder run completed. Check the reminder log for per-message results.");
      }
      await refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="animate-in-up space-y-5">
      <PageHeader
        eyebrow="Reminders"
        title="WhatsApp reminders"
        description="Manual wa.me links are logged as opened until you confirm the message was sent. Automatic sending uses only the official Meta Cloud API."
        actions={
          <>
            {isSuperAdmin ? (
              <Button variant="outline" size="sm" icon={<Settings2 className="h-4 w-4" />} onClick={() => setConfigOpen(true)}>
                Configuration
              </Button>
            ) : null}
            {isSuperAdmin ? (
              <Button variant="outline" size="sm" icon={<Sparkles className="h-4 w-4" />} onClick={() => void runScheduler()} loading={running}>
                Run automatic now
              </Button>
            ) : null}
            <Link to="/reminder-logs">
              <Button size="sm" icon={<MessageCircle className="h-4 w-4" />}>Reminder logs</Button>
            </Link>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Card>
          <CardHeader
            title="Channel status"
            description="Manual mode never claims a message was delivered."
            action={<Badge tone={status?.configured ? "ok" : "warn"} dot>{status?.configured ? "API configured" : "Manual only"}</Badge>}
          />
          <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4">
            <StatCard label="Mode" value={<span className="capitalize">{status?.mode || "manual"}</span>} tone="volt" />
            <StatCard label="Opened" value={status?.month.opened ?? 0} hint="This month" tone="warn" />
            <StatCard label="Sent" value={status?.month.sent ?? 0} hint="Confirmed/API" tone="ok" />
            <StatCard label="Failed" value={status?.month.failed ?? 0} tone={(status?.month.failed ?? 0) > 0 ? "danger" : "neutral"} />
          </div>
          <dl className="divide-y divide-line-soft border-t border-line-soft text-sm">
            <Row label="Phone number ID" value={status?.phoneNumberId || "Not set"} />
            <Row label="Access token" value={status?.tokenConfigured ? "Stored in Script Properties" : "Not stored"} />
            <Row label="Templates" value={status ? `${status.templates.expiry} · ${status.templates.payment} (${status.templates.language})` : "—"} />
            <Row label="Last automatic run" value={status?.lastRunAt ? formatDateTime(status.lastRunAt) : "Never"} />
            {status?.lastResult ? <Row label="Last result" value={status.lastResult} /> : null}
          </dl>
        </Card>

        <Card>
          <CardHeader title="How sending works" />
          <div className="space-y-3 p-5 text-xs leading-relaxed text-mist">
            <p className="flex gap-2">
              <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-volt" />
              <span><strong className="text-cream">Manual:</strong> opens WhatsApp with a prefilled message, logs it as <em>Opened</em>, and asks you to confirm once you actually send it.</span>
            </p>
            <p className="flex gap-2">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-info" />
              <span><strong className="text-cream">Automatic:</strong> requires the official Meta Cloud API, an approved template, consent and a stored token. Failures are retried and logged.</span>
            </p>
            <p className="flex gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
              <span>No unofficial automation is used. A message is only marked sent after API acceptance or your explicit confirmation.</span>
            </p>
          </div>
        </Card>
      </div>

      <Card>
        <div className="flex flex-wrap items-end gap-2 border-b border-line-soft p-4">
          <Tabs
            value={type}
            onChange={setType}
            tabs={[
              { value: "all", label: "All", count: candidatesQuery.data?.counts.due },
              { value: "Expiry", label: "Expiry", count: candidatesQuery.data?.counts.expiry },
              { value: "Payment", label: "Payment", count: candidatesQuery.data?.counts.payment },
            ]}
          />
          <SearchInput value={search} onChange={setSearch} placeholder="Search member, phone, invoice…" className="min-w-[220px] flex-1" />
          <label className="flex items-center gap-2 pb-1 text-xs text-mist">
            <input type="checkbox" checked={includeContacted} onChange={(e) => setIncludeContacted(e.target.checked)} className="h-4 w-4 accent-[#c8f24e]" />
            Include already contacted
          </label>
          <Button variant="ghost" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => void candidatesQuery.refetch()} loading={candidatesQuery.isFetching}>
            Refresh
          </Button>
        </div>

        {candidatesQuery.isLoading ? (
          <LoadingBlock label="Finding members who need a reminder…" />
        ) : candidatesQuery.isError ? (
          <p className="px-5 py-10 text-center text-sm text-danger">{errorMessage(candidatesQuery.error)}</p>
        ) : candidates.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
            <CheckCheck className="h-8 w-8 text-ok" />
            <p className="text-sm font-medium text-cream">No reminders due right now</p>
            <p className="max-w-md text-xs text-mist">Memberships expiring in the reminder window and invoices with a balance will appear here.</p>
          </div>
        ) : (
          <ul className="divide-y divide-line-soft">
            {candidates.map((candidate) => {
              const key = `${candidate.memberId}-${candidate.type}-${candidate.invoiceNumber}`;
              return (
                <li key={key} className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link to={`/members/${encodeURIComponent(candidate.memberId)}`} className="text-sm font-semibold text-cream hover:text-volt">
                          {candidate.memberName}
                        </Link>
                        <Badge tone={candidate.type === "Payment" ? "warn" : "volt"}>{candidate.type}</Badge>
                        {!candidate.consent ? <Badge tone="danger" dot>No WhatsApp consent</Badge> : null}
                        {candidate.lastStatus ? <Badge tone="neutral">Last: {candidate.lastStatus}</Badge> : null}
                      </div>
                      <p className="mt-1 text-xs text-mist">
                        {candidate.memberId} · {candidate.phone || "No phone"}
                        {candidate.type === "Payment" && candidate.invoiceNumber ? ` · ${candidate.invoiceNumber} · ${money(candidate.balance ?? 0)} due` : ""}
                        {candidate.type === "Expiry" && candidate.expiryDate ? ` · expires ${formatDate(candidate.expiryDate)}` : ""}
                      </p>
                      <p className="mt-2 max-w-2xl whitespace-pre-line rounded-lg border border-line-soft bg-ink-soft px-3 py-2 text-[11px] leading-relaxed text-mist">
                        {candidate.message}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      {candidate.alreadyContacted && candidate.lastStatus === "Opened" && candidate.logId ? (
                        <Button size="sm" variant="secondary" icon={<CheckCheck className="h-3.5 w-3.5" />} loading={confirming} onClick={() => void confirmSent(candidate.logId!)}>
                          Mark sent
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        icon={<Send className="h-3.5 w-3.5" />}
                        loading={busyId === candidate.memberId + candidate.type}
                        disabled={!candidate.phone || !candidate.manualAllowed}
                        onClick={() => void openReminder(candidate)}
                      >
                        Open WhatsApp
                      </Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Modal
        open={Boolean(opened)}
        onClose={() => setOpened(null)}
        title="Was the message sent?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpened(null)} disabled={confirming}>Not yet</Button>
            <Button icon={<CheckCheck className="h-4 w-4" />} loading={confirming} onClick={() => opened && void confirmSent(opened.logId)}>
              Yes, mark as sent
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-mist">
          <p>
            WhatsApp was opened for <strong className="text-cream">{opened?.memberName}</strong> with the reminder message. The log currently says <Badge tone="warn">Opened</Badge>.
          </p>
          <p className="text-xs">Only confirm after you actually press send in WhatsApp. Confirming does not prove delivery — it records your confirmation.</p>
          {opened ? (
            <a href={opened.waLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs text-volt hover:underline">
              <ExternalLink className="h-3.5 w-3.5" /> Reopen WhatsApp
            </a>
          ) : null}
        </div>
      </Modal>

      <WhatsAppConfigModal
        open={configOpen}
        onClose={() => setConfigOpen(false)}
        status={status || null}
        onSaved={async () => {
          setConfigOpen(false);
          await refresh();
        }}
      />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 px-5 py-3">
      <dt className="text-xs text-mist-dim">{label}</dt>
      <dd className="max-w-[60%] text-right text-xs text-cream">{value}</dd>
    </div>
  );
}

function WhatsAppConfigModal({
  open,
  onClose,
  status,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  status: WhatsAppStatus | null;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [form, setForm] = useState(() => configForm(status));
  const [accessToken, setAccessToken] = useState("");
  const [clearToken, setClearToken] = useState(false);
  const [testPhone, setTestPhone] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(configForm(status));
      setAccessToken("");
      setClearToken(false);
      setTestPhone("");
      setError("");
    }
  }, [open, status]);

  const set = (key: keyof ReturnType<typeof configForm>, value: string | boolean) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      await api("updateWhatsAppConfig", {
        mode: form.mode,
        phoneNumberId: form.phoneNumberId.trim(),
        apiVersion: form.apiVersion.trim(),
        templateExpiry: form.templateExpiry.trim(),
        templatePayment: form.templatePayment.trim(),
        templateLanguage: form.templateLanguage.trim(),
        requireConsent: form.requireConsent,
        dailyLimit: Number(form.dailyLimit),
        retryLimit: Number(form.retryLimit),
        accessToken: accessToken.trim() || undefined,
        clearToken,
      });
      toast.success("WhatsApp configuration saved.");
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const sendTest = async () => {
    setError("");
    setTesting(true);
    try {
      const result = await api<{ messageId: string; note: string }>("sendTestWhatsApp", { phone: testPhone.trim() });
      toast.success(result.note || `Meta accepted test message ${result.messageId}.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setTesting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="WhatsApp configuration"
      description="The Meta access token is stored in Apps Script Script Properties and never returned to the browser."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button form="whatsapp-config-form" type="submit" loading={saving}>Save configuration</Button>
        </>
      }
    >
      <form id="whatsapp-config-form" onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Mode" required hint="Manual is the safe default. Automatic uses Meta's official Cloud API.">
            <Select value={form.mode} onChange={(e) => set("mode", e.target.value)}>
              <option value="manual">Manual links only</option>
              <option value="automatic">Automatic (Meta Cloud API)</option>
              <option value="disabled">Disabled</option>
            </Select>
          </Field>
          <Field label="Phone number ID" hint="From Meta WhatsApp Business API setup.">
            <Input value={form.phoneNumberId} onChange={(e) => set("phoneNumberId", e.target.value)} placeholder="e.g. 123456789012345" />
          </Field>
          <Field label="API version">
            <Input value={form.apiVersion} onChange={(e) => set("apiVersion", e.target.value)} placeholder="v23.0" />
          </Field>
          <Field label="Template language">
            <Input value={form.templateLanguage} onChange={(e) => set("templateLanguage", e.target.value)} placeholder="en" />
          </Field>
          <Field label="Expiry template">
            <Input value={form.templateExpiry} onChange={(e) => set("templateExpiry", e.target.value)} placeholder="membership_expiry_reminder" />
          </Field>
          <Field label="Payment template">
            <Input value={form.templatePayment} onChange={(e) => set("templatePayment", e.target.value)} placeholder="payment_reminder" />
          </Field>
          <Field label="Daily limit">
            <Input type="number" min="1" max="500" value={form.dailyLimit} onChange={(e) => set("dailyLimit", e.target.value)} />
          </Field>
          <Field label="Retry limit">
            <Input type="number" min="0" max="10" value={form.retryLimit} onChange={(e) => set("retryLimit", e.target.value)} />
          </Field>
        </div>

        <div className="rounded-xl border border-line bg-ink-soft p-3.5">
          <Switch
            checked={form.requireConsent}
            onChange={(checked) => set("requireConsent", checked)}
            label="Require recorded WhatsApp consent"
            description="Strongly recommended. Members without consent are excluded from automatic sends."
          />
        </div>

        <div className="space-y-3 rounded-xl border border-line p-4">
          <p className="text-xs font-medium text-cream">Meta access token</p>
          <Field label="Permanent access token" hint={status?.tokenConfigured ? "A token is already stored. Leave blank to keep it." : "Paste the permanent token generated in Meta Business settings."}>
            <Textarea value={accessToken} onChange={(e) => setAccessToken(e.target.value)} rows={2} placeholder={status?.tokenConfigured ? "•••••••• (stored)" : "Paste token"} autoComplete="off" spellCheck={false} />
          </Field>
          {status?.tokenConfigured ? (
            <label className="flex items-center gap-2 text-xs text-danger">
              <input type="checkbox" checked={clearToken} onChange={(e) => setClearToken(e.target.checked)} className="h-4 w-4 accent-[#c8f24e]" />
              Remove the stored token (disables automatic sending)
            </label>
          ) : null}
        </div>

        <div className="space-y-3 rounded-xl border border-line p-4">
          <p className="text-xs font-medium text-cream">Send a test message</p>
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Phone number" className="min-w-[180px] flex-1">
              <Input value={testPhone} onChange={(e) => setTestPhone(e.target.value)} placeholder="10-digit number" inputMode="tel" />
            </Field>
            <Button type="button" variant="secondary" size="sm" onClick={() => void sendTest()} loading={testing} disabled={!testPhone.trim()}>
              Send test
            </Button>
          </div>
          <p className="text-[11px] text-mist-dim">Save the configuration before testing. Meta may charge for template messages.</p>
        </div>

        {error ? <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs text-danger">{error}</p> : null}
      </form>
    </Modal>
  );
}

function configForm(status: WhatsAppStatus | null) {
  return {
    mode: status?.mode || "manual",
    phoneNumberId: status?.phoneNumberId || "",
    apiVersion: status?.apiVersion || "v23.0",
    templateExpiry: status?.templates.expiry || "membership_expiry_reminder",
    templatePayment: status?.templates.payment || "payment_reminder",
    templateLanguage: status?.templates.language || "en",
    requireConsent: status?.requireConsent ?? true,
    dailyLimit: String(status?.dailyLimit ?? 50),
    retryLimit: String(status?.retryLimit ?? 3),
  };
}
