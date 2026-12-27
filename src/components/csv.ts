const FORMULA_START = /^[=+\-@]/u;

/** Cells that start like a formula are prefixed so spreadsheets treat them as text. */
const cell = (value: unknown) => {
  const text = String(value ?? "");
  const safe =
    typeof value === "string" && FORMULA_START.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
};

export const downloadCsv = (name: string, rows: unknown[][]) => {
  const blob = new Blob(
    [`\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}`],
    { type: "text/csv" }
  );
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
};
