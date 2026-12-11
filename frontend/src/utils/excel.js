/**
 * excel.js - Excel import/export with SheetJS (the "xlsx" package).
 * SheetJS is big (~400 KB), so it is loaded only when first needed
 * with a dynamic import(): pages that never touch Excel never download it.
 *
 * Everything happens in the browser: no file is uploaded to the server,
 * only the parsed rows (as JSON) are sent to /api/assets/import.
 */
import { todayISO } from './format.js';

const loadXLSX = () => import('xlsx');

/** Column headers expected in an import file (row 1 of the sheet). */
export const IMPORT_COLUMNS = [
  'asset_tag',
  'category',
  'brand_model',
  'serial_no',
  'purchase_date',
  'purchase_price',
  'warranty_end',
  'status',
  'assigned_to_email',
  'notes',
];

const DATE_FIELDS = ['purchase_date', 'warranty_end'];

/**
 * Export rows to an .xlsx file and download it.
 * @param rows     array of objects
 * @param columns  [{ key: 'asset_tag', label: 'Asset Tag' }, ...]
 */
export async function exportToExcel(rows, columns, fileBaseName, sheetName = 'Data') {
  const XLSX = await loadXLSX();
  const header = columns.map((c) => c.label);
  const body = rows.map((row) =>
    columns.map((c) => {
      const value = c.exportValue ? c.exportValue(row) : row[c.key];
      return value ?? '';
    })
  );

  const sheet = XLSX.utils.aoa_to_sheet([header, ...body]); // aoa = "array of arrays"
  // Make each column roughly as wide as its longest value
  sheet['!cols'] = columns.map((c, i) => ({
    wch: Math.min(50, Math.max(c.label.length, ...body.map((r) => String(r[i]).length)) + 2),
  }));

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, sheetName.slice(0, 31)); // Excel limit: 31 chars
  XLSX.writeFile(workbook, `${fileBaseName}-${todayISO()}.xlsx`);
}

/** Download an empty template with the right headers and one example row. */
export async function downloadImportTemplate() {
  const XLSX = await loadXLSX();
  const example = [
    'IT-LAP-101', 'Laptop', 'Dell Latitude 5440', 'DL5440-EXAMPLE1', '2025-01-15',
    185000, '2028-01-15', 'Working', '', 'Delete this example row',
  ];
  const sheet = XLSX.utils.aoa_to_sheet([IMPORT_COLUMNS, example]);
  sheet['!cols'] = IMPORT_COLUMNS.map((c) => ({ wch: Math.max(14, c.length + 2) }));
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Assets');
  XLSX.writeFile(workbook, 'asset-import-template.xlsx');
}

/** "Asset Tag" / "ASSET-TAG" / " asset tag " -> "asset_tag" */
function normalizeHeader(header) {
  return String(header).trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

const pad = (n) => String(n).padStart(2, '0');

/**
 * Excel stores dates as numbers (days since 1900), but people also type
 * them as text. Return "YYYY-MM-DD" when we can, otherwise the original text
 * (the server will then report it as an invalid date).
 */
function normalizeDate(XLSX, value) {
  if (value === '' || value === null || value === undefined) return '';
  if (typeof value === 'number') {
    const d = XLSX.SSF.parse_date_code(value); // timezone-safe {y, m, d}
    return d ? `${d.y}-${pad(d.m)}-${pad(d.d)}` : String(value);
  }
  if (value instanceof Date) {
    return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
  }
  const text = String(value).trim();
  // DD/MM/YYYY or DD-MM-YYYY (common in Pakistan) -> YYYY-MM-DD
  const dmy = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (dmy) return `${dmy[3]}-${pad(dmy[2])}-${pad(dmy[1])}`;
  return text;
}

/**
 * Read the first sheet of an .xlsx/.xls/.csv file.
 * Resolves to { rows, headers, missingColumns }. Each row has `_row`,
 * its row number in Excel, so errors can point to the exact line.
 */
export async function readExcelFile(file) {
  const XLSX = await loadXLSX();
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new Error('The file has no sheets.');

  // defval: '' keeps empty cells; raw: true keeps numbers as numbers
  const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: true });

  const rows = rawRows.map((raw) => {
    const row = { _row: raw.__rowNum__ + 1 }; // __rowNum__ is 0-based
    for (const [header, value] of Object.entries(raw)) {
      const key = normalizeHeader(header);
      if (!key) continue;
      row[key] = DATE_FIELDS.includes(key)
        ? normalizeDate(XLSX, value)
        : typeof value === 'string' ? value.trim() : value;
    }
    return row;
  });

  const headers = rows.length ? Object.keys(rows[0]).filter((k) => k !== '_row') : [];
  const missingColumns = ['asset_tag', 'category'].filter((c) => !headers.includes(c));
  return { rows, headers, missingColumns };
}
