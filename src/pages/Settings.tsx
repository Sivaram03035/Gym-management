import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CloudUpload,
  Database,
  ExternalLink,
  Loader2,
  Save,
  ShieldCheck,
  MessageCircle,
  Wrench,
} from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import type { SettingDef } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  ErrorBlock,
  Field,
  Input,
  LoadingBlock,
  PageHeader,
  Select,
  StatCard,
  Switch,
  Tabs,
  Textarea,
  useToast,
} from "@/components/ui";
import { formatDateTime } from "@/lib/utils";

interface SettingsResponse {
  settings: Record<string, string>;
  definitions: SettingDef[];
  groups: string[];
  whatsappConfigured: boolean;
  database: {
    spreadsheetId: string;
    spreadsheetName: string;
    schemaVersion: string;
    appVersion: string;
    spreadsheetUrl: string;
  };
  backup: {
    enabled: boolean;
    retentionDays: number;
    lastBackupAt: string;
    lastBackupFile: string;
    lastBackupUrl: string;
    folderName: string;
  };
}

const GROUP_LABELS: Record<string, { label: string; description: string }> = {
  business: { label: "Business", description: "Gym identity, currency, invoice numbering and receipt details." },
  reminders: { label: "Reminders", description: "Expiry and payment reminder windows, consent and sending limits." },
  whatsapp: { label: "WhatsApp", description: "Channel mode and Meta Cloud API settings. The token itself is stored outside the sheet." },
  billing: { label: "Billing", description: "Tax, discounts and payment behaviour." },
  security: { label: "Security", description: "Session length, password policy and login lockout." },
  backup: { label: "Backup", description: "Drive backup schedule and retention." },
};

export default function SettingsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [group, setGroup] = useState("business");
  const [values, setValues] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [backingUp, setBackingUp] = useState(false);
  const [initOpen, setInitOpen] = useState(false);
  const [initializing, setInitializing] = useState(false);

  const query = useQuery({
    queryKey: ["settings"],
    queryFn: () => api<SettingsResponse>("getSettings"),
  });

  const data = query.data;

  useEffect(() => {
    if (data) {
      setValues(data.settings);
      setDirty(new Set());
    }
  }, [data]);

  const defsByGroup = useMemo(() => {
    const map: Record<string, SettingDef[]> = {};
    (data?.definitions || []).forEach((def) => {
      if (!map[def.group]) map[def.group] = [];
      map[def.group].push(def);
    });
    return map;
  }, [data]);

  const groups = data?.groups?.length ? data.groups : Object.keys(GROUP_LABELS);
  const currentDefs = defsByGroup[group] || [];

  const setValue = (key: string, value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
    setDirty((current) => new Set(current).add(key));
  };

  const save = async () => {
    setError("");
    if (!data) return;
    const editable = new Set(data.definitions.filter((def) => !def.system).map((def) => def.key));
    const payload: Record<string, string> = {};
    Object.keys(values).forEach((key) => {
      if (editable.has(key)) payload[key] = values[key] ?? "";
    });
    if (!Object.keys(payload).length) {
      toast.error("There are no editable settings to save.");
      return;
    }
    setSaving(true);
    try {
      await api("updateSettings", { settings: payload });
      toast.success("Settings saved. Changes are audited.");
      setDirty(new Set());
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["settings"] }),
        queryClient.invalidateQueries({ queryKey: ["whatsapp"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const runBackup = async () => {
    setBackingUp(true);
    try {
      const result = await api<{ status?: { lastBackupFile?: string } }>("runBackup", {}, { timeoutMs: 120_000 });
      toast.success(`Drive backup created${result.status?.lastBackupFile ? `: ${result.status.lastBackupFile}` : "."}`);
      await queryClient.invalidateQueries({ queryKey: ["settings"] });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBackingUp(false);
    }
  };

  const initialize = async () => {
    setInitializing(true);
    try {
      const result = await api<{ warnings?: string[] }>("initializeDatabase", {}, { timeoutMs: 120_000 });
      toast.success("Database check complete. Existing data was preserved.");
      if (result.warnings?.length) toast.toast(`${result.warnings.length} warning(s): ${result.warnings.slice(0, 3).join(" · ")}`, "info");
      setInitOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["settings"] });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setInitializing(false);
    }
  };

  if (query.isLoading) return <LoadingBlock label="Loading settings…" />;
  if (query.isError || !data) {
    return <ErrorBlock message="Settings could not be loaded." onRetry={() => void query.refetch()} />;
  }

  return (
    <div className="animate-in-up space-y-5">
      <PageHeader
        eyebrow="Administration"
        title="Settings"
        description="Business details, reminder policy, billing defaults, security and backups. Settings are stored in the Sheets Settings tab."
        actions={
          <Button size="sm" icon={<Save className="h-4 w-4" />} onClick={() => void save()} loading={saving} disabled={dirty.size === 0}>
            Save changes{dirty.size ? ` (${dirty.size})` : ""}
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Schema version" value={data.database.schemaVersion} hint={`App ${data.database.appVersion}`} icon={<Database className="h-5 w-5" />} tone="volt" />
        <StatCard label="WhatsApp API" value={<span className="text-base">{data.whatsappConfigured ? "Configured" : "Not configured"}</span>} hint={`Mode: ${data.settings.whatsapp_mode || "manual"}`} icon={<MessageCircle className="h-5 w-5" />} tone={data.whatsappConfigured ? "ok" : "warn"} />
        <StatCard label="Backups" value={data.backup.enabled ? "Enabled" : "Off"} hint={`${data.backup.retentionDays} day retention`} icon={<CloudUpload className="h-5 w-5" />} tone={data.backup.enabled ? "ok" : "neutral"} />
        <StatCard label="Editable fields" value={data.definitions.filter((def) => !def.system).length} hint={`${data.definitions.length} total settings`} tone="info" />
      </div>

      <Tabs
        value={group}
        onChange={(next) => { setGroup(next); setError(""); }}
        tabs={groups.map((key) => ({ value: key, label: GROUP_LABELS[key]?.label || key }))}
      />

      <Card>
        <CardHeader
          title={GROUP_LABELS[group]?.label || group}
          description={GROUP_LABELS[group]?.description}
          action={group === "whatsapp" ? <Badge tone={data.whatsappConfigured ? "ok" : "warn"} dot>{data.whatsappConfigured ? "Token stored" : "No token stored"}</Badge> : null}
        />
        {currentDefs.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-mist">No settings in this group.</p>
        ) : (
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            {currentDefs.map((def) => {
              const value = values[def.key] ?? "";
              const isDirty = dirty.has(def.key);
              const hint = def.system ? "Maintained by the system — read only." : isDirty ? "Unsaved change." : undefined;
              return (
                <Field
                  key={def.key}
                  label={<span className="inline-flex items-center gap-2">{def.label}{def.required ? "" : <span className="text-[10px] text-mist-dim">optional</span>}{isDirty ? <span className="h-1.5 w-1.5 rounded-full bg-volt" /> : null}</span>}
                  hint={hint}
                  className={def.type === "dayList" || def.key === "gym_address" || def.key === "invoice_footer" ? "sm:col-span-2" : undefined}
                >
                  {def.type === "bool" ? (
                    <div className="rounded-xl border border-line bg-ink-soft px-3.5 py-2.5">
                      <Switch
                        checked={value === "true"}
                        onChange={(checked) => setValue(def.key, checked ? "true" : "false")}
                        label={value === "true" ? "Enabled" : "Disabled"}
                        disabled={def.system}
                      />
                    </div>
                  ) : def.type === "enum" && def.options?.length ? (
                    <Select value={value} onChange={(e) => setValue(def.key, e.target.value)} disabled={def.system}>
                      {def.options.map((option) => <option key={option} value={option}>{option}</option>)}
                    </Select>
                  ) : def.type === "int" || def.type === "number" ? (
                    <Input
                      type="number"
                      value={value}
                      min={def.min ?? 0}
                      max={def.max}
                      step={def.type === "number" ? "0.01" : "1"}
                      onChange={(e) => setValue(def.key, e.target.value)}
                      disabled={def.system}
                    />
                  ) : def.type === "dayList" ? (
                    <Input value={value} onChange={(e) => setValue(def.key, e.target.value)} placeholder="e.g. 5,2,0" disabled={def.system} />
                  ) : def.maxLength && def.maxLength > 200 ? (
                    <Textarea value={value} onChange={(e) => setValue(def.key, e.target.value)} rows={2} disabled={def.system} />
                  ) : (
                    <Input value={value} onChange={(e) => setValue(def.key, e.target.value)} disabled={def.system} />
                  )}
                </Field>
              );
            })}
          </div>
        )}
        {group === "whatsapp" ? (
          <div className="border-t border-line-soft px-5 py-3.5 text-[11px] leading-relaxed text-mist">
            <ShieldCheck className="mr-1.5 inline h-3.5 w-3.5 text-volt" />
            The Meta access token is stored in Apps Script Script Properties, never in a sheet or the browser response. Add or replace it from the{" "}
            <a href="/whatsapp" className="text-volt hover:underline">WhatsApp reminders</a> configuration dialog.
          </div>
        ) : null}
        {error ? <p className="mx-5 mb-4 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs text-danger">{error}</p> : null}
        <div className="flex flex-wrap justify-end gap-2 border-t border-line-soft px-5 py-3.5">
          <Button variant="secondary" size="sm" onClick={() => { setValues(data.settings); setDirty(new Set()); setError(""); }} disabled={saving || dirty.size === 0}>
            Discard changes
          </Button>
          <Button size="sm" icon={<Save className="h-4 w-4" />} onClick={() => void save()} loading={saving} disabled={dirty.size === 0}>
            Save settings
          </Button>
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Database" description="The spreadsheet is the only database." action={<a href={data.database.spreadsheetUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-volt hover:underline">Open sheet <ExternalLink className="inline h-3 w-3" /></a>} />
          <dl className="divide-y divide-line-soft">
            <Row label="Spreadsheet" value={data.database.spreadsheetName} />
            <Row label="Spreadsheet ID" value={<span className="break-all font-mono text-[11px]">{data.database.spreadsheetId}</span>} />
            <Row label="Schema version" value={data.database.schemaVersion} />
            <Row label="App version" value={data.database.appVersion} />
          </dl>
          <div className="border-t border-line-soft p-4">
            <Button variant="outline" size="sm" icon={<Wrench className="h-3.5 w-3.5" />} onClick={() => setInitOpen(true)}>Check / upgrade sheets</Button>
            <p className="mt-2 text-[11px] text-mist-dim">Adds missing tabs, headers and validations. Existing rows are never deleted.</p>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Backups"
            description={`Drive folder: ${data.backup.folderName}`}
            action={<Badge tone={data.backup.enabled ? "ok" : "neutral"} dot>{data.backup.enabled ? "Scheduled" : "Disabled"}</Badge>}
          />
          <dl className="divide-y divide-line-soft">
            <Row label="Last backup" value={data.backup.lastBackupAt ? formatDateTime(data.backup.lastBackupAt) : "Never"} />
            <Row label="Last file" value={data.backup.lastBackupFile || "—"} />
            <Row label="Retention" value={`${data.backup.retentionDays} days`} />
          </dl>
          <div className="flex flex-wrap gap-2 border-t border-line-soft p-4">
            <Button size="sm" icon={backingUp ? <Loader2 className="h-4 w-4 animate-spin" /> : <CloudUpload className="h-4 w-4" />} onClick={() => void runBackup()} loading={backingUp}>
              Run backup now
            </Button>
            {data.backup.lastBackupUrl ? (
              <a href={data.backup.lastBackupUrl} target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm" icon={<ExternalLink className="h-3.5 w-3.5" />}>Open last backup</Button>
              </a>
            ) : null}
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={initOpen}
        onClose={() => setInitOpen(false)}
        onConfirm={() => void initialize()}
        loading={initializing}
        title="Check and upgrade the database?"
        confirmLabel="Run safe upgrade"
        tone="primary"
        message={
          <>
            The backend adds missing sheets, normalizes headers and regenerates dashboard formulas. It does <strong className="text-cream">not</strong> delete member, membership, invoice, payment or expense rows. A Drive backup is created first when backup is enabled.
          </>
        }
      />
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 py-3">
      <dt className="text-xs text-mist-dim">{label}</dt>
      <dd className="max-w-[62%] break-words text-right text-xs text-cream">{value}</dd>
    </div>
  );
}
