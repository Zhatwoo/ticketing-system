type Cell = string | number | null;

function cell(value: Cell) {
  if (value === null) return "";
  if (typeof value === "number") return String(value);
  // A quote in front makes spreadsheets show the text instead of running it as a formula.
  const safe = /^\s*[=+\-@]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export const toCsv = (rows: Cell[][]) => rows.map((row) => row.map(cell).join(",")).join("\r\n");
