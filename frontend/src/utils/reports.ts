export type Row = Record<string, string | number | null | undefined>;

export type ReportSection =
  | { type: "table"; heading?: string; columns: string[]; rows: string[][] }
  | {
      type: "entries";
      heading?: string;
      entries: { title: string; meta: [string, string][]; body: string }[];
    };

export function exportCSV(filename: string, rows: Row[]): void {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);

  const escapeCSV = (value: unknown) => {
    let text = String(value ?? "");
    // Stop spreadsheet apps from running saved text as a formula.
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };

  const content = [
    headers.map(escapeCSV).join(","),
    ...rows.map(row => headers.map(header => escapeCSV(row[header])).join(",")),
  ].join("\r\n");

  const url = URL.createObjectURL(
    new Blob(["﻿" + content], { type: "text/csv;charset=utf-8;" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const escapeHTML = (value: unknown) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    char =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char
  );

const REPORT_CSS = `
  @page { margin: 14mm; }
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", Arial, sans-serif; color: #16242d; margin: 0; padding: 24px; }
  header { border-bottom: 3px solid #0e6e6e; padding-bottom: 12px; margin-bottom: 18px; }
  .brand { color: #0e6e6e; font-size: 11px; font-weight: 700; }
  h1 { font-size: 22px; margin: 4px 0; }
  h2 { font-size: 15px; margin: 22px 0 8px; }
  .sub { color: #5d6d78; font-size: 11px; margin: 2px 0; }
  table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
  th, td { border: 1px solid #d9e1e5; padding: 7px 8px; text-align: left; vertical-align: top; overflow-wrap: anywhere; white-space: pre-wrap; }
  th { background: #e8f1f1; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; }
  article { border-bottom: 1px solid #d9e1e5; padding: 12px 0; }
  h3 { font-size: 13px; margin: 0 0 6px; break-after: avoid; }
  dl { display: grid; grid-template-columns: 130px 1fr; gap: 3px 10px; font-size: 11px; margin: 0 0 8px; }
  dt { color: #5d6d78; }
  dd { margin: 0; overflow-wrap: anywhere; }
  .body { font-size: 11.5px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; margin: 0; }
  @media print { body { padding: 0; } * { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
`;

function renderSection(section: ReportSection): string {
  const heading = section.heading ? `<h2>${escapeHTML(section.heading)}</h2>` : "";

  if (section.type === "table") {
    const head = section.columns.map(c => `<th>${escapeHTML(c)}</th>`).join("");
    const body = section.rows
      .map(row => `<tr>${row.map(cell => `<td>${escapeHTML(cell)}</td>`).join("")}</tr>`)
      .join("");
    return `${heading}<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }

  const entries = section.entries
    .map(
      entry => `<article><h3>${escapeHTML(entry.title)}</h3>
        <dl>${entry.meta
          .map(([k, v]) => `<dt>${escapeHTML(k)}</dt><dd>${escapeHTML(v)}</dd>`)
          .join("")}</dl>
        <p class="body">${escapeHTML(entry.body)}</p></article>`
    )
    .join("");
  return heading + entries;
}

/**
 * Opens a print-ready report. Choose "Save as PDF" in the print dialog.
 * Returns false when the browser blocked the pop-up.
 */
export function openPrintReport(options: {
  fileName: string;
  title: string;
  subtitle: string;
  sections: ReportSection[];
}): boolean {
  const reportWindow = window.open("", "_blank");
  if (!reportWindow) return false;

  reportWindow.document.write(`<!DOCTYPE html>
    <html lang="en"><head><meta charset="utf-8">
    <title>${escapeHTML(options.fileName)}</title><style>${REPORT_CSS}</style></head>
    <body><header>
      <div class="brand">MarketLens</div>
      <h1>${escapeHTML(options.title)}</h1>
      <p class="sub">${escapeHTML(options.subtitle)}</p>
      <p class="sub">Generated ${escapeHTML(new Date().toLocaleString())}</p>
    </header>${options.sections.map(renderSection).join("")}</body></html>`);
  reportWindow.document.close();

  window.setTimeout(() => {
    reportWindow.focus();
    reportWindow.print();
  }, 300);
  return true;
}
