// Must match the enums in backend/models/Asset.js
export const CATEGORIES = ['Laptop', 'Desktop', 'Printer', 'UPS', 'Router', 'Other'];
export const STATUSES = ['Working', 'Under Repair', 'Retired'];

// Suggested departments (the field is free text, these appear as suggestions)
export const DEPARTMENTS = ['IT', 'Accounts', 'HR', 'Operations'];

// Status colours are reserved for status only (never reused for other series).
// Working = good (green), Under Repair = warning (amber), Retired = neutral grey.
export const STATUS_COLORS = {
  Working: '#0aac23',
  'Under Repair': '#fbb315',
  Retired: '#9ca3af',
};

// One hue for single-series charts (magnitude)
export const CHART_BLUE = '#257de0';
export const CHART_INK = '#191919';
export const CHART_INK_MUTED = '#666666';
export const CHART_GRID = '#e7e7e7';
export const CHART_AXIS = '#c2c2c2';
