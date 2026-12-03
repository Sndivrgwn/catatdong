/**
 * Utilitas CSV aman (RFC-4180) dengan mitigasi CSV Formula Injection (Poin 8.2).
 * Mendukung pemisah koma (,) maupun titik koma (;) agar kompatibel dengan Excel Indonesia.
 */

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

/**
 * Mencegah CSV Formula Injection saat file dibuka di Excel/Google Sheets.
 * Nilai teks yang dimulai dengan =, +, -, @, tab, atau CR diawali tanda petik tunggal (').
 */
export function sanitizeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  if (typeof value === "string" && FORMULA_PREFIX.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeCsv(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): string {
  const headerLine = headers.map((h) => sanitizeCsvCell(h)).join(",");
  const dataLines = rows.map((row) =>
    row.map((cell) => sanitizeCsvCell(cell)).join(",")
  );
  // Tambahkan UTF-8 BOM agar Excel membaca karakter UTF-8 dengan benar
  return `\uFEFF${[headerLine, ...dataLines].join("\r\n")}\r\n`;
}

function detectDelimiter(firstLine: string): "," | ";" {
  let commas = 0;
  let semicolons = 0;
  let inQuotes = false;

  for (let i = 0; i < firstLine.length; i += 1) {
    const ch = firstLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === ",") commas += 1;
      if (ch === ";") semicolons += 1;
    }
  }

  return semicolons > commas ? ";" : ",";
}

export function parseCsv(rawText: string): {
  headers: string[];
  rows: string[][];
} {
  const text = rawText.replace(/^\uFEFF/, "").trim();
  if (!text) return { headers: [], rows: [] };

  const firstNewline = text.indexOf("\n");
  const firstLine = firstNewline === -1 ? text : text.slice(0, firstNewline);
  const delimiter = detectDelimiter(firstLine);

  const parsedRows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(currentField.trim());
      currentField = "";
    } else if (ch === "\r" && next === "\n") {
      currentRow.push(currentField.trim());
      parsedRows.push(currentRow);
      currentRow = [];
      currentField = "";
      i += 1;
    } else if (ch === "\n" || ch === "\r") {
      currentRow.push(currentField.trim());
      parsedRows.push(currentRow);
      currentRow = [];
      currentField = "";
    } else {
      currentField += ch;
    }
  }

  currentRow.push(currentField.trim());
  if (currentRow.some((cell) => cell !== "")) {
    parsedRows.push(currentRow);
  }

  const [headers = [], ...rows] = parsedRows;
  return {
    headers: headers.map((h) => h.toLowerCase().trim()),
    rows: rows.filter((r) => r.some((cell) => cell !== "")),
  };
}
