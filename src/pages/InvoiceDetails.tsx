import { useState } from "react";
import type { ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { jsPDF } from "jspdf";
import { ArrowLeft, IndianRupee, Printer, ReceiptText } from "lucide-react";
import { api } from "@/lib/api";
import type { Invoice, Member, Membership, Payment } from "@/lib/types";
import {
  Button,
  Card,
  CardHeader,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  StatusBadge,
  TableScroll,
  tdClass,
  thClass,
  tableClass,
} from "@/components/ui";
import { RecordPaymentModal } from "@/components/forms";
import { formatDate, formatDateTime, money } from "@/lib/utils";

interface InvoiceDetail {
  invoice: Invoice;
  member: Member | null;
  membership: Membership | null;
  business: Record<string, string>;
}

export default function InvoiceDetails() {
  const { invoiceNumber = "" } = useParams();
  const queryClient = useQueryClient();
  const [paying, setPaying] = useState(false);

  const query = useQuery({
    queryKey: ["invoice", invoiceNumber],
    queryFn: () => api<InvoiceDetail>("getInvoiceById", { invoiceNumber }),
    enabled: Boolean(invoiceNumber),
  });

  if (query.isLoading) return <LoadingBlock label="Loading invoice…" />;
  if (query.isError || !query.data) {
    return (
      <div className="space-y-4">
        <ErrorBlock message={`Invoice ${invoiceNumber} could not be loaded.`} onRetry={() => void query.refetch()} />
        <div className="text-center"><Link to="/invoices" className="text-sm text-volt hover:underline">Back to invoices</Link></div>
      </div>
    );
  }

  const { invoice, member, membership, business } = query.data;
  const payments = invoice.payments || [];

  return (
    <div className="animate-in-up space-y-5">
      <PageHeader
        eyebrow="Invoice"
        title={invoice.invoiceNumber}
        description={`${invoice.memberName || invoice.memberId} · ${formatDate(invoice.invoiceDate)} · ${invoice.paymentStatus}`}
        actions={
          <>
            <Link to="/invoices"><Button variant="ghost" size="sm" icon={<ArrowLeft className="h-4 w-4" />}>Invoices</Button></Link>
            <Button variant="outline" size="sm" icon={<Printer className="h-4 w-4" />} onClick={() => printInvoice(invoice, member, business)}>Print</Button>
            <Button variant="outline" size="sm" icon={<ReceiptText className="h-4 w-4" />} onClick={() => downloadInvoicePdf(invoice, member, business)}>PDF</Button>
            {invoice.balance > 0 ? (
              <Button size="sm" icon={<IndianRupee className="h-4 w-4" />} onClick={() => setPaying(true)}>Record payment</Button>
            ) : null}
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Card className="overflow-hidden">
          <div className="bg-forest px-6 py-6 text-cream">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-volt">New Warriors Gym &amp; Fitness Zone</p>
                <p className="mt-1 text-xs text-mist">{business.gym_address || "Near GH, Main Road, Devathanappatti"}</p>
                <p className="text-xs text-mist">{business.gym_phone || "9876543210"}{business.gym_email ? ` · ${business.gym_email}` : ""}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-wider text-mist">Invoice</p>
                <p className="font-display text-lg font-bold text-volt">{invoice.invoiceNumber}</p>
                <p className="text-xs text-mist">{formatDate(invoice.invoiceDate)}</p>
              </div>
            </div>
          </div>

          <div className="grid gap-6 p-6 sm:grid-cols-2">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-mist-dim">Billed to</p>
              <p className="mt-1 text-sm font-medium text-cream">{invoice.memberName || member?.fullName || invoice.memberId}</p>
              <p className="text-xs text-mist">{invoice.memberId}</p>
              {member?.phone ? <p className="text-xs text-mist">{member.phone}</p> : null}
              {member?.address ? <p className="text-xs text-mist">{member.address}</p> : null}
            </div>
            <div className="sm:text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-mist-dim">Payment status</p>
              <div className="mt-1"><StatusBadge status={invoice.paymentStatus} /></div>
              {membership ? <p className="mt-2 text-xs text-mist">{membership.plan} · {membership.membershipId}</p> : null}
            </div>
          </div>

          <TableScroll>
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Description</th>
                  <th className={`${thClass} text-right`}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {membership ? (
                  <tr>
                    <td className={tdClass}>
                      <p className="text-cream">{membership.plan} membership</p>
                      <p className="text-[11px] text-mist-dim">{formatDate(membership.startDate)} → {formatDate(membership.endDate)} · {membership.durationDays} days</p>
                    </td>
                    <td className={`${tdClass} text-right text-cream`}>{money(invoice.subtotal)}</td>
                  </tr>
                ) : (
                  <tr>
                    <td className={tdClass}>
                      <p className="text-cream">Invoice charges</p>
                      {invoice.notes ? <p className="text-[11px] text-mist-dim">{invoice.notes}</p> : null}
                    </td>
                    <td className={`${tdClass} text-right text-cream`}>{money(invoice.subtotal)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </TableScroll>

          <div className="ml-auto max-w-xs space-y-2 p-5 text-sm">
            <TotalRow label="Subtotal" value={money(invoice.subtotal)} />
            {invoice.discount > 0 ? <TotalRow label="Discount" value={`− ${money(invoice.discount)}`} /> : null}
            {invoice.tax > 0 ? <TotalRow label="Tax" value={money(invoice.tax)} /> : null}
            <div className="flex items-center justify-between border-t border-line-soft pt-2">
              <span className="font-medium text-cream">Total</span>
              <span className="font-display text-lg font-semibold text-volt">{money(invoice.total)}</span>
            </div>
            <TotalRow label="Paid" value={money(invoice.paidAmount)} />
            <div className="flex items-center justify-between rounded-lg bg-panel-3 px-3 py-2">
              <span className="text-xs text-mist">Balance due</span>
              <span className={`font-semibold ${invoice.balance > 0 ? "text-warn" : "text-ok"}`}>{money(invoice.balance)}</span>
            </div>
          </div>

          <div className="border-t border-line-soft px-6 py-3 text-[11px] text-mist-dim">
            {business.invoice_footer || "Thank you for training with us. Stay strong!"}
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Payments" description="Only confirmed payments reduce the balance." />
            {payments.length ? (
              <ul className="divide-y divide-line-soft">
                {payments.map((payment) => (
                  <li key={payment.paymentId} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div>
                      <p className="text-sm text-cream">{money(payment.amount)} · {payment.method}</p>
                      <p className="text-[11px] text-mist-dim">{formatDate(payment.paymentDate)}{payment.reference ? ` · ${payment.reference}` : ""}</p>
                    </div>
                    <span className="text-[11px] text-mist-dim">{payment.receivedBy || ""}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-8 text-center text-xs text-mist">No payments recorded on this invoice.</p>
            )}
            {invoice.balance > 0 ? (
              <div className="border-t border-line-soft p-4">
                <Button className="w-full" onClick={() => setPaying(true)} icon={<IndianRupee className="h-4 w-4" />}>Record payment</Button>
              </div>
            ) : null}
          </Card>

          <Card>
            <CardHeader title="Linked records" />
            <dl className="divide-y divide-line-soft">
              <InfoRow label="Member" value={member ? <Link className="text-volt hover:underline" to={`/members/${encodeURIComponent(member.memberId)}`}>{member.fullName}</Link> : invoice.memberId} />
              <InfoRow label="Membership" value={membership ? membership.membershipId : "—"} />
              <InfoRow label="Created" value={formatDateTime(invoice.createdAt)} />
              <InfoRow label="UPI" value={business.gym_upi || "—"} />
            </dl>
            {invoice.notes ? <p className="border-t border-line-soft px-5 py-3 text-xs text-mist">{invoice.notes}</p> : null}
          </Card>
        </div>
      </div>

      <RecordPaymentModal
        open={paying}
        onClose={() => setPaying(false)}
        target={{ invoiceNumber: invoice.invoiceNumber, balance: invoice.balance, total: invoice.total, memberName: invoice.memberName, memberId: invoice.memberId }}
        onSuccess={async () => {
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["invoice", invoiceNumber] }),
            queryClient.invalidateQueries({ queryKey: ["invoices"] }),
            queryClient.invalidateQueries({ queryKey: ["payments"] }),
            queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
          ]);
        }}
      />
    </div>
  );
}

function TotalRow({ label, value }: { label: string; value: string }) {
  return <div className="flex items-center justify-between"><span className="text-mist">{label}</span><span className="text-cream">{value}</span></div>;
}

function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-5 py-3">
      <dt className="text-xs text-mist-dim">{label}</dt>
      <dd className="text-right text-sm text-cream">{value}</dd>
    </div>
  );
}

function printInvoice(invoice: Invoice, member: Member | null, business: Record<string, string>) {
  const win = window.open("", "_blank", "noopener,noreferrer,width=900,height=1000");
  if (!win) {
    window.alert("Allow pop-ups to print this invoice.");
    return;
  }
  const payments = invoice.payments || [];
  const rows = payments.map((payment: Payment) => `<tr><td>${esc(formatDate(payment.paymentDate))}</td><td>${esc(payment.method)}</td><td>${esc(payment.reference || "")}</td><td class="r">${esc(money(payment.amount))}</td></tr>`).join("");
  win.document.write(`<!doctype html><html><head><title>${esc(invoice.invoiceNumber)}</title><style>
    body{font-family:-apple-system,"Segoe UI",Arial,sans-serif;color:#17231d;margin:0;padding:32px}
    header{background:#0f3b28;color:#f2f6ec;padding:22px 26px;border-radius:12px}
    .brand{color:#c8f24e;font-size:10px;letter-spacing:.16em;text-transform:uppercase;font-weight:700}
    h1{margin:6px 0 2px;font-size:22px}.muted{color:#a9bdb2;font-size:11px}
    .grid{display:flex;justify-content:space-between;gap:24px;margin:24px 0}
    .grid h2{font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:#6d7b74;margin:0 0 4px}
    table{width:100%;border-collapse:collapse;font-size:12px;margin-top:8px}
    th{background:#0f3b28;color:#c8f24e;text-align:left;padding:8px}
    td{border-bottom:1px solid #e2e8e0;padding:8px}.r{text-align:right}
    .totals{margin-left:auto;width:280px;margin-top:16px;font-size:13px}
    .totals div{display:flex;justify-content:space-between;padding:5px 0}
    .totals .total{border-top:2px solid #0f3b28;font-weight:700;font-size:16px}
    footer{margin-top:26px;border-top:1px solid #e2e8e0;padding-top:12px;font-size:10px;color:#7b8a82}
    @media print{body{padding:0}header{border-radius:0}}
  </style></head><body>
  <header><div class="brand">New Warriors Gym &amp; Fitness Zone</div><h1>Invoice ${esc(invoice.invoiceNumber)}</h1>
  <div class="muted">${esc(business.gym_address || "")} · ${esc(business.gym_phone || "")}</div></header>
  <div class="grid"><div><h2>Billed to</h2><strong>${esc(invoice.memberName || member?.fullName || invoice.memberId)}</strong><div class="muted">${esc(invoice.memberId)}${member?.phone ? ` · ${esc(member.phone)}` : ""}</div></div>
  <div style="text-align:right"><h2>Invoice date</h2>${esc(formatDate(invoice.invoiceDate))}<div class="muted">Status: ${esc(invoice.paymentStatus)}</div></div></div>
  <table><thead><tr><th>Description</th><th class="r">Amount</th></tr></thead><tbody>
  <tr><td>${esc(invoice.plan || "Invoice charges")}${invoice.notes ? `<div class="muted">${esc(invoice.notes)}</div>` : ""}</td><td class="r">${esc(money(invoice.subtotal))}</td></tr>
  </tbody></table>
  <div class="totals">
    <div><span>Subtotal</span><span>${esc(money(invoice.subtotal))}</span></div>
    <div><span>Discount</span><span>- ${esc(money(invoice.discount))}</span></div>
    <div><span>Tax</span><span>${esc(money(invoice.tax))}</span></div>
    <div class="total"><span>Total</span><span>${esc(money(invoice.total))}</span></div>
    <div><span>Paid</span><span>${esc(money(invoice.paidAmount))}</span></div>
    <div><span>Balance due</span><span>${esc(money(invoice.balance))}</span></div>
  </div>
  ${payments.length ? `<h2 style="margin-top:24px;font-size:11px;text-transform:uppercase;color:#6d7b74">Payments</h2><table><thead><tr><th>Date</th><th>Method</th><th>Reference</th><th class="r">Amount</th></tr></thead><tbody>${rows}</tbody></table>` : ""}
  <footer>${esc(business.invoice_footer || "Thank you for training with us. Stay strong!")}${business.gym_upi ? `<br/>UPI: ${esc(business.gym_upi)}` : ""}</footer>
  <script>window.onload=function(){window.print()}</script></body></html>`);
  win.document.close();
}

function downloadInvoicePdf(invoice: Invoice, member: Member | null, business: Record<string, string>) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const width = doc.internal.pageSize.getWidth();
  doc.setFillColor(15, 59, 40);
  doc.rect(0, 0, width, 34, "F");
  doc.setTextColor(200, 242, 78);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("NEW WARRIORS GYM & FITNESS ZONE", 14, 11);
  doc.setTextColor(242, 246, 236);
  doc.setFontSize(17);
  doc.text(`Invoice ${invoice.invoiceNumber}`, 14, 21);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(178, 200, 188);
  doc.text(`${business.gym_address || ""}  ·  ${business.gym_phone || ""}`, 14, 28);

  doc.setTextColor(40, 52, 46);
  doc.setFontSize(10);
  doc.text("Billed to", 14, 46);
  doc.setFont("helvetica", "bold");
  doc.text(invoice.memberName || member?.fullName || invoice.memberId, 14, 52);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`${invoice.memberId}${member?.phone ? `  ·  ${member.phone}` : ""}`, 14, 57);
  doc.text(`Invoice date: ${formatDate(invoice.invoiceDate)}`, 140, 46);
  doc.text(`Status: ${invoice.paymentStatus}`, 140, 52);

  doc.setFillColor(15, 59, 40);
  doc.rect(14, 66, width - 28, 8, "F");
  doc.setTextColor(200, 242, 78);
  doc.setFont("helvetica", "bold");
  doc.text("Description", 16, 71.5);
  doc.text("Amount", width - 16, 71.5, { align: "right" });

  doc.setTextColor(40, 52, 46);
  doc.setFont("helvetica", "normal");
  doc.text(`${invoice.plan || "Invoice charges"}${invoice.notes ? ` - ${invoice.notes}` : ""}`.slice(0, 90), 16, 82);
  doc.text(money(invoice.subtotal), width - 16, 82, { align: "right" });
  doc.setDrawColor(220, 228, 224);
  doc.line(14, 86, width - 14, 86);

  const rows: Array<[string, string]> = [
    ["Subtotal", money(invoice.subtotal)],
    ["Discount", `- ${money(invoice.discount)}`],
    ["Tax", money(invoice.tax)],
    ["Total", money(invoice.total)],
    ["Paid", money(invoice.paidAmount)],
    ["Balance due", money(invoice.balance)],
  ];
  let y = 94;
  rows.forEach(([label, value], index) => {
    if (index === 3) {
      doc.setFont("helvetica", "bold");
      doc.setDrawColor(15, 59, 40);
      doc.line(140, y - 5, width - 14, y - 5);
    }
    doc.text(label, 140, y);
    doc.text(value, width - 16, y, { align: "right" });
    if (index === 3) doc.setFont("helvetica", "normal");
    y += 7;
  });

  doc.setFontSize(8);
  doc.setTextColor(120, 132, 124);
  doc.text(business.invoice_footer || "Thank you for training with us. Stay strong!", 14, 280);
  if (business.gym_upi) doc.text(`UPI: ${business.gym_upi}`, 14, 285);
  doc.save(`${invoice.invoiceNumber}.pdf`);
}

function esc(value: string): string {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
