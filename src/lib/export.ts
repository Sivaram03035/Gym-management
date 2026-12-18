import { strToU8, zipSync } from "fflate";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { downloadBlob, formatDateTime, money } from "./utils";

export interface ExportColumn {
  key: string;
  label: string;
}

export type ExportRow = Record<string, string | number | boolean | null | undefined>;

function cellText(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

/** Neutralises spreadsheet formula injection while keeping real numbers intact. */
function csvSafe(value: string): string {
  if (/^[=+\-@\t\r]/.test(value) && Number.isNaN(Number(value))) return `'${value}`;
  return value;
}

export function toCsv(columns: ExportColumn[], rows: ExportRow[]): string {
  const escape = (raw: string) => {
    const value = csvSafe(raw);
    return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
  };
  const header = columns.map((c) => escape(c.label)).join(",");
  const body = rows.map((row) => columns.map((c) => escape(cellText(row[c.key]))).join(","));
  return [header, ...body].join("\r\n");
}

export function exportCsv(filename: string, columns: ExportColumn[], rows: ExportRow[]) {
  const csv = toCsv(columns, rows);
  downloadBlob(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }), `${filename}.csv`);
}

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
}

function columnLetter(index: number): string {
  let n = index;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

/**
 * Minimal but standards-compliant .xlsx writer (keeps the bundle small and
 * avoids the vulnerable xlsx package). Strings use inlineStr so no shared
 * string table is required.
 */
export function exportExcel(filename: string, columns: ExportColumn[], rows: ExportRow[], sheetName = "Report") {
  const widths = columns.map((col) => {
    const longest = rows.reduce((max, row) => Math.max(max, cellText(row[col.key]).length), col.label.length);
    return Math.min(48, Math.max(10, longest + 2));
  });

  const headerCells = columns
    .map((col, idx) => {
      const ref = `${columnLetter(idx + 1)}1`;
      return `<c r="${ref}" s="1" t="inlineStr"><is><t>${xmlEscape(col.label)}</t></is></c>`;
    })
    .join("");

  const bodyRows = rows
    .map((row, rowIdx) => {
      const cells = columns
        .map((col, colIdx) => {
          const ref = `${columnLetter(colIdx + 1)}${rowIdx + 2}`;
          const raw = row[col.key];
          if (typeof raw === "number" && Number.isFinite(raw)) {
            return `<c r="${ref}"><v>${raw}</v></c>`;
          }
          const text = cellText(raw);
          if (!text) return `<c r="${ref}"/>`;
          return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(text)}</t></is></c>`;
        })
        .join("");
      return `<row r="${rowIdx + 2}">${cells}</row>`;
    })
    .join("");

  const cols = widths.map((w, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`).join("");

  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${cols}</cols>
<sheetData><row r="1">${headerCells}</row>${bodyRows}</sheetData>
</worksheet>`;

  const workbook = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="${xmlEscape(sheetName).slice(0, 31)}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF0F3B28"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFC8F24E"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>
</styleSheet>`;

  const archive = zipSync({
    "[Content_Types].xml": strToU8(contentTypes),
    "_rels/.rels": strToU8(rels),
    "xl/workbook.xml": strToU8(workbook),
    "xl/_rels/workbook.xml.rels": strToU8(workbookRels),
    "xl/styles.xml": strToU8(styles),
    "xl/worksheets/sheet1.xml": strToU8(sheet),
  });

  downloadBlob(
    new Blob([archive], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    `${filename}.xlsx`
  );
}

export interface PdfOptions {
  title: string;
  subtitle?: string;
  summary?: Array<{ label: string; value: string | number }>;
  filename?: string;
  orientation?: "portrait" | "landscape";
}

export function exportPdf(columns: ExportColumn[], rows: ExportRow[], options: PdfOptions) {
  const orientation = options.orientation ?? (columns.length > 6 ? "landscape" : "portrait");
  const doc = new jsPDF({ orientation, unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;

  doc.setFillColor(15, 59, 40);
  doc.rect(0, 0, pageWidth, 32, "F");
  doc.setTextColor(200, 242, 78);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("NEW WARRIORS GYM & FITNESS ZONE", margin, 10);
  doc.setTextColor(242, 246, 236);
  doc.setFontSize(16);
  doc.text(options.title, margin, 19);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(178, 200, 188);
  doc.text(options.subtitle || formatDateTime(new Date()), margin, 26);

  let cursor = 40;
  if (options.summary?.length) {
    doc.setTextColor(30, 42, 36);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    const perRow = 3;
    options.summary.slice(0, 6).forEach((item, idx) => {
      const col = idx % perRow;
      const row = Math.floor(idx / perRow);
      const x = margin + col * ((pageWidth - margin * 2) / perRow);
      const y = cursor + row * 12;
      doc.setTextColor(110, 124, 116);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.text(item.label, x, y);
      doc.setTextColor(20, 32, 26);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text(String(item.value), x, y + 5);
    });
    cursor += Math.ceil(Math.min(options.summary.length, 6) / perRow) * 12 + 4;
  }

  autoTable(doc, {
    startY: cursor,
    head: [columns.map((c) => c.label)],
    body: rows.map((row) => columns.map((c) => cellText(row[c.key]))),
    margin: { left: margin, right: margin },
    styles: { fontSize: 7.5, cellPadding: 2, textColor: [40, 52, 46] },
    headStyles: { fillColor: [15, 59, 40], textColor: [200, 242, 78], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [244, 248, 239] },
    didDrawPage: () => {
      const pageHeight = doc.internal.pageSize.getHeight();
      doc.setFontSize(7);
      doc.setTextColor(130, 140, 134);
      doc.text(
        `Generated ${formatDateTime(new Date())}  ·  New Warriors Gym & Fitness Zone`,
        margin,
        pageHeight - 8
      );
      doc.text(`Page ${doc.getNumberOfPages()}`, pageWidth - margin - 12, pageHeight - 8);
    },
  });

  doc.save(`${options.filename || options.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`);
}

/** Print-friendly report in a new window (no PDF library required). */
export function printTable(columns: ExportColumn[], rows: ExportRow[], options: PdfOptions) {
  const win = window.open("", "_blank", "noopener,noreferrer,width=1100,height=800");
  if (!win) {
    window.alert("Allow pop-ups to print this report.");
    return;
  }
  const summaryHtml = (options.summary || [])
    .map((item) => `<div class="stat"><span>${escapeHtml(item.label)}</span><strong>${escapeHtml(String(item.value))}</strong></div>`)
    .join("");
  const table = `
    <table>
      <thead><tr>${columns.map((c) => `<th>${escapeHtml(c.label)}</th>`).join("")}</tr></thead>
      <tbody>${rows
        .map(
          (row) =>
            `<tr>${columns
              .map((c) => {
                const raw = row[c.key];
                const value = typeof raw === "number" && /amount|price|total|balance|paid|billed|collected|expenses|net|discount|tax|subtotal/i.test(c.key) ? money(raw) : cellText(raw);
                return `<td>${escapeHtml(value)}</td>`;
              })
              .join("")}</tr>`
        )
        .join("")}</tbody>
    </table>`;

  win.document.write(`<!doctype html><html><head><title>${escapeHtml(options.title)}</title>
  <style>
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, "Segoe UI", Roboto, Arial, sans-serif; margin: 0; padding: 32px; color: #19231e; }
    header { border-bottom: 3px solid #0f3b28; padding-bottom: 14px; margin-bottom: 18px; }
    .brand { color: #0f3b28; font-size: 11px; letter-spacing: 0.14em; font-weight: 700; text-transform: uppercase; }
    h1 { margin: 6px 0 2px; font-size: 24px; }
    .sub { color: #6d7b74; font-size: 12px; }
    .stats { display: flex; flex-wrap: wrap; gap: 10px; margin: 16px 0 20px; }
    .stat { border: 1px solid #dce4da; border-radius: 10px; padding: 8px 12px; min-width: 130px; }
    .stat span { display: block; font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: #708076; }
    .stat strong { font-size: 15px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th { background: #0f3b28; color: #c8f24e; text-align: left; padding: 7px 8px; }
    td { border-bottom: 1px solid #e2e8e0; padding: 6px 8px; vertical-align: top; }
    tbody tr:nth-child(even) { background: #f6f9f3; }
    footer { margin-top: 18px; font-size: 10px; color: #87948c; }
    @media print { body { padding: 0; } thead { display: table-header-group; } }
  </style></head><body>
  <header>
    <div class="brand">New Warriors Gym &amp; Fitness Zone</div>
    <h1>${escapeHtml(options.title)}</h1>
    <div class="sub">${escapeHtml(options.subtitle || "")}</div>
  </header>
  ${summaryHtml ? `<section class="stats">${summaryHtml}</section>` : ""}
  ${table}
  <footer>Generated ${escapeHtml(formatDateTime(new Date()))} · ${rows.length} row(s)</footer>
  <script>window.onload = function () { window.print(); };</script>
  </body></html>`);
  win.document.close();
}

function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
