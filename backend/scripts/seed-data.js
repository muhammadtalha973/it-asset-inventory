/**
 * seed-data.js - sample data: 10 employees (4 departments), 30 assets, 15 repairs.
 *
 * Relations use natural keys (email, asset_tag) instead of ids, because
 * MongoDB creates the ids when the documents are inserted.
 * `inDays(18)` = 18 days from today. EVERY future warranty date uses inDays,
 * so the "expiring in 30 days" list (and the tests) give the same result
 * whatever day you run it. Past dates (already expired) can stay fixed.
 */

/** 'YYYY-MM-DD' for today + n days (local calendar date) */
function inDays(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  const pad = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const EMPLOYEES = [
  { name: 'Ahmed Raza', department: 'IT', email: 'ahmed.raza@company.local' },
  { name: 'Bilal Hussain', department: 'IT', email: 'bilal.hussain@company.local' },
  { name: 'Sana Memon', department: 'IT', email: 'sana.memon@company.local' },
  { name: 'Farhan Ali', department: 'Accounts', email: 'farhan.ali@company.local' },
  { name: 'Ayesha Siddiqui', department: 'Accounts', email: 'ayesha.siddiqui@company.local' },
  { name: 'Imran Shaikh', department: 'Accounts', email: 'imran.shaikh@company.local' },
  { name: 'Nida Qureshi', department: 'HR', email: 'nida.qureshi@company.local' },
  { name: 'Kashif Abbasi', department: 'HR', email: 'kashif.abbasi@company.local' },
  { name: 'Zainab Soomro', department: 'Operations', email: 'zainab.soomro@company.local' },
  { name: 'Usman Mahar', department: 'Operations', email: 'usman.mahar@company.local' },
];

// [asset_tag, category, brand_model, serial_no, purchase_date, purchase_price, warranty_end, status, assigned email, notes]
const ASSET_ROWS = [
  // Laptops
  ['IT-LAP-001', 'Laptop', 'Dell Latitude 5420', 'DL5420-7H2K9P1', '2022-03-15', 185000, '2025-03-15', 'Working', 'ahmed.raza@company.local', 'IT Manager laptop'],
  ['IT-LAP-002', 'Laptop', 'HP ProBook 450 G8', 'HP450G8-5CD1234XY', '2022-06-10', 165000, '2025-06-10', 'Working', 'bilal.hussain@company.local', null],
  ['IT-LAP-003', 'Laptop', 'Lenovo ThinkPad E14 Gen 4', 'LNE14-PF3ABC12', '2023-12-20', 175000, inDays(18), 'Working', 'sana.memon@company.local', null],
  ['IT-LAP-004', 'Laptop', 'Dell Latitude 3520', 'DL3520-9J4M2Q8', '2021-09-05', 140000, '2024-09-05', 'Working', 'farhan.ali@company.local', null],
  ['IT-LAP-005', 'Laptop', 'HP EliteBook 840 G9', 'HP840G9-5CG2271AB', '2024-08-14', 245000, inDays(246), 'Working', 'ayesha.siddiqui@company.local', null],
  ['IT-LAP-006', 'Laptop', 'Lenovo ThinkPad T14 Gen 3', 'LNT14-PF4XYZ77', '2024-02-01', 230000, inDays(25), 'Working', 'nida.qureshi@company.local', null],
  ['IT-LAP-007', 'Laptop', 'Dell Vostro 3510', 'DV3510-4K8L1M2', '2023-05-22', 125000, '2026-05-22', 'Working', 'zainab.soomro@company.local', null],
  ['IT-LAP-008', 'Laptop', 'HP 250 G9', 'HP250G9-CND3345QW', '2025-01-10', 115000, inDays(40), 'Working', null, 'Spare laptop in IT store'],
  ['IT-LAP-009', 'Laptop', 'Dell Inspiron 15 3511', 'DI3511-2B7C9D3', '2019-11-18', 95000, '2021-11-18', 'Retired', null, 'Motherboard failure, not economical to repair'],
  ['IT-LAP-010', 'Laptop', 'Lenovo IdeaPad 3 15ITL6', 'LNIP3-MP2D4E55', '2025-07-03', 120000, inDays(204), 'Working', 'usman.mahar@company.local', null],
  // Desktops
  ['IT-DSK-001', 'Desktop', 'Dell OptiPlex 7090 MT', 'DO7090-6F1G2H3', '2022-01-12', 160000, '2025-01-12', 'Working', 'imran.shaikh@company.local', null],
  ['IT-DSK-002', 'Desktop', 'HP ProDesk 400 G7', 'HP400G7-8CG0451ZX', '2022-04-25', 135000, '2025-04-25', 'Working', 'kashif.abbasi@company.local', null],
  ['IT-DSK-003', 'Desktop', 'Lenovo ThinkCentre M70s', 'LNM70S-S1H2J3K4', '2023-02-08', 145000, '2026-02-08', 'Working', 'zainab.soomro@company.local', 'Operations control room PC'],
  ['IT-DSK-004', 'Desktop', 'Dell OptiPlex 3080 SFF', 'DO3080-3P4Q5R6', '2021-06-30', 110000, '2024-06-30', 'Working', 'ahmed.raza@company.local', 'Server room monitoring PC'],
  ['IT-DSK-005', 'Desktop', 'HP EliteDesk 800 G6', 'HP800G6-2UA1122PL', '2024-10-15', 185000, inDays(9), 'Working', null, 'Spare desktop in IT store'],
  ['IT-DSK-006', 'Desktop', 'HP Compaq 8200 Elite', 'HP8200-MXL2140AB', '2016-03-01', 70000, '2019-03-01', 'Retired', null, 'Replaced by IT-DSK-002'],
  // Printers
  ['IT-PRN-001', 'Printer', 'HP LaserJet Pro M404dn', 'HPM404-VNB3K12345', '2022-02-14', 68000, '2025-02-14', 'Working', null, 'Accounts section, 1st floor'],
  ['IT-PRN-002', 'Printer', 'Canon imageCLASS MF445dw', 'CNMF445-XQR90021', '2023-03-09', 95000, '2026-03-09', 'Working', null, 'HR office'],
  ['IT-PRN-003', 'Printer', 'Epson EcoTank L3250', 'EPL3250-X8YZ1234', '2024-05-20', 45000, '2026-05-20', 'Working', null, 'Reception'],
  ['IT-PRN-004', 'Printer', 'HP LaserJet Enterprise M507dn', 'HPM507-PHB8L5566', '2025-03-11', 175000, inDays(28), 'Working', null, 'Operations, shared printer'],
  ['IT-PRN-005', 'Printer', 'Brother HL-L2350DW', 'BRL2350-U63987A1', '2018-08-08', 35000, '2019-08-08', 'Retired', null, 'Drum unit worn out'],
  // UPS
  ['IT-UPS-001', 'UPS', 'APC Back-UPS 1100VA BX1100C', 'APCBX11-3B2201X45', '2022-03-15', 32000, '2024-03-15', 'Working', 'ahmed.raza@company.local', null],
  ['IT-UPS-002', 'UPS', 'APC Smart-UPS 1500VA SMT1500I', 'APCSMT15-AS2109Y88', '2021-10-01', 145000, '2024-10-01', 'Working', null, 'Server room'],
  ['IT-UPS-003', 'UPS', 'Eaton 5E 1500VA', 'ETN5E15-G123K4567', '2024-06-18', 52000, '2026-06-18', 'Working', null, 'Network rack, 2nd floor'],
  ['IT-UPS-004', 'UPS', 'APC Back-UPS 650VA BX650LI', 'APCBX65-9B2310Z11', '2025-02-02', 18000, inDays(63), 'Working', 'farhan.ali@company.local', null],
  // Routers
  ['IT-RTR-001', 'Router', 'Cisco ISR 4331', 'CSC4331-FDO2331A1BC', '2021-05-05', 650000, '2026-05-05', 'Working', null, 'Core router, server room rack 1'],
  ['IT-RTR-002', 'Router', 'TP-Link Archer C80', 'TPLC80-2236512001', '2023-07-12', 15000, '2026-07-12', 'Working', null, 'HR wing Wi-Fi'],
  ['IT-RTR-003', 'Router', 'MikroTik hEX RB750Gr3', 'MKT750-HG8090KXY', '2024-09-09', 22000, '2026-09-09', 'Working', null, 'Accounts VLAN'],
  // Other
  ['IT-OTH-001', 'Other', 'Epson EB-X51 Projector', 'EPX51-X5MK1100299', '2023-11-11', 135000, '2025-11-11', 'Working', null, 'Conference room'],
  ['IT-OTH-002', 'Other', 'Hikvision NVR DS-7608NI-K2', 'HKV7608-E12345678', '2024-01-25', 85000, inDays(55), 'Working', null, 'CCTV recorder'],
];

const ASSETS = ASSET_ROWS.map(
  ([asset_tag, category, brand_model, serial_no, purchase_date, purchase_price, warranty_end, status, email, notes]) => ({
    asset_tag, category, brand_model, serial_no, purchase_date, purchase_price, warranty_end, status, email, notes,
  })
);

// Repairs with repair_date null are OPEN: the post-save hook in
// models/MaintenanceLog.js switches those assets to 'Under Repair'.
const REPAIRS = [
  { asset_tag: 'IT-LAP-001', issue: 'Keyboard replaced (several keys not responding)', repair_date: '2023-11-20', cost: 6500, technician: 'Bilal Hussain' },
  { asset_tag: 'IT-LAP-002', issue: 'Windows corrupted, OS reinstalled', repair_date: '2024-02-05', cost: 0, technician: 'Sana Memon' },
  { asset_tag: 'IT-LAP-004', issue: 'Charging port loose, port re-soldered', repair_date: '2023-06-14', cost: 3500, technician: 'Ali Computers (vendor)' },
  { asset_tag: 'IT-LAP-004', issue: 'Battery swollen, replacement ordered', repair_date: null, cost: 12000, technician: 'Bilal Hussain' },
  { asset_tag: 'IT-LAP-007', issue: 'Screen flickering, display cable replaced', repair_date: '2025-04-03', cost: 8000, technician: 'Ali Computers (vendor)' },
  { asset_tag: 'IT-LAP-009', issue: 'Motherboard failure diagnosed, beyond economical repair', repair_date: '2024-12-01', cost: 1500, technician: 'Bilal Hussain' },
  { asset_tag: 'IT-DSK-001', issue: 'RAM upgraded from 8 GB to 16 GB', repair_date: '2024-07-10', cost: 9500, technician: 'Sana Memon' },
  { asset_tag: 'IT-DSK-002', issue: 'Hard disk replaced with 512 GB SSD', repair_date: '2025-01-18', cost: 11000, technician: 'Sana Memon' },
  { asset_tag: 'IT-DSK-003', issue: 'Power supply unit failed', repair_date: null, cost: 7500, technician: 'Ali Computers (vendor)' },
  { asset_tag: 'IT-PRN-001', issue: 'Paper jam, pickup roller replaced', repair_date: '2024-09-22', cost: 4500, technician: 'HP Service Center' },
  { asset_tag: 'IT-PRN-002', issue: 'Fuser unit error, part on order', repair_date: null, cost: 18000, technician: 'Canon Service Center' },
  { asset_tag: 'IT-PRN-003', issue: 'Print head cleaning and alignment', repair_date: '2025-08-30', cost: 1500, technician: 'Bilal Hussain' },
  { asset_tag: 'IT-UPS-001', issue: 'Internal battery replaced', repair_date: '2024-03-28', cost: 9000, technician: 'Bilal Hussain' },
  { asset_tag: 'IT-UPS-002', issue: 'Backup time under 5 minutes, battery pack replacement', repair_date: null, cost: 42000, technician: 'APC Authorized Dealer' },
  { asset_tag: 'IT-RTR-001', issue: 'IOS firmware upgrade and configuration backup', repair_date: '2025-06-15', cost: 0, technician: 'Ahmed Raza' },
];

module.exports = { EMPLOYEES, ASSETS, REPAIRS };
