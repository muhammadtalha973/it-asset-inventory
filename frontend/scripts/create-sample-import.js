/**
 * Creates database/sample-import.xlsx - an example file for "Import from Excel".
 *   cd frontend && npm run sample:xlsx
 *
 * It contains 8 good rows and 2 rows that are wrong ON PURPOSE,
 * so you can see how the app reports failed rows:
 *   - IT-LAP-104: category "Tablet" is not allowed
 *   - IT-LAP-001: this tag already exists in the seed data
 */
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import * as XLSX from 'xlsx';

XLSX.set_fs(fs); // Node.js needs this so XLSX.writeFile can save files

const here = path.dirname(fileURLToPath(import.meta.url));
const output = path.resolve(here, '../../database/sample-import.xlsx');

const header = [
  'asset_tag', 'category', 'brand_model', 'serial_no', 'purchase_date',
  'purchase_price', 'warranty_end', 'status', 'assigned_to_email', 'notes',
];

const rows = [
  ['IT-LAP-101', 'Laptop', 'Dell Latitude 5440', 'DL5440-IMP0001', '2026-01-15', 210000, '2029-01-15', 'Working', 'kashif.abbasi@company.local', 'Imported from Excel'],
  ['IT-LAP-102', 'Laptop', 'HP ProBook 440 G10', 'HP440G10-IMP0002', '2026-02-03', 195000, '2029-02-03', 'Working', '', 'New stock'],
  ['IT-LAP-103', 'laptop', 'Lenovo ThinkPad L14', 'LNL14-IMP0003', '2026-02-03', 205000, '2029-02-03', 'working', 'imran.shaikh@company.local', 'Lower-case category/status are accepted'],
  ['IT-DSK-101', 'Desktop', 'Dell OptiPlex 7010', 'DO7010-IMP0004', '2026-03-10', 175000, '2029-03-10', 'Working', '', ''],
  ['IT-PRN-101', 'Printer', 'HP LaserJet Pro 4003dn', 'HP4003-IMP0005', '2026-03-22', 89000, '2027-03-22', 'Working', '', 'Admin block'],
  ['IT-UPS-101', 'UPS', 'APC Easy UPS 2kVA', 'APCE2K-IMP0006', '2026-04-05', 98000, '2028-04-05', 'Working', '', 'Server room backup'],
  ['IT-RTR-101', 'Router', 'Cisco Catalyst 8200', 'CSC8200-IMP0007', '2026-05-18', 720000, '2029-05-18', 'Working', '', 'Branch office router'],
  ['IT-OTH-101', 'Other', 'Logitech MeetUp Conference Camera', 'LGMU-IMP0008', '2026-06-01', 165000, '2028-06-01', 'Working', '', 'Board room'],
  ['IT-LAP-104', 'Tablet', 'Samsung Galaxy Tab S9', 'SGTS9-IMP0009', '2026-06-10', 150000, '2027-06-10', 'Working', '', 'WILL FAIL: Tablet is not a valid category'],
  ['IT-LAP-001', 'Laptop', 'Duplicate tag example', 'DUP-IMP0010', '2026-06-12', 100000, '2027-06-12', 'Working', '', 'WILL FAIL: IT-LAP-001 already exists'],
];

const sheet = XLSX.utils.aoa_to_sheet([header, ...rows]);
sheet['!cols'] = header.map((h) => ({ wch: Math.max(14, h.length + 4) }));
sheet['!cols'][2] = { wch: 32 };
sheet['!cols'][9] = { wch: 42 };

const workbook = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(workbook, sheet, 'Assets');
XLSX.writeFile(workbook, output);

console.log(`Created ${output}`);
