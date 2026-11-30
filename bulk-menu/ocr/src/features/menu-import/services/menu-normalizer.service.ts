import { photoColumn, sizePriceColumns } from './column-mapper.service';
import { emptyMenuItem, type ColumnMapping, type MenuDraft, type RawSheet, type RawValue } from '../models/menu.types';
export function parsePrice(value: RawValue | undefined): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || !value.trim()) return null;
  const cleaned = value.trim().replace(/^[₹$€£]\s*/, '').replace(/\s*[₹$€£]$/, '');
  if (!/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(cleaned)) return null;
  const number = Number(cleaned.replace(/,/g, ''));
  return Number.isFinite(number) ? number : null;
}
export function parseAvailability(value: RawValue | undefined): boolean | string | null {
  if (typeof value === 'boolean') return value;
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const text = String(value).trim().toLowerCase();
  if (['true', 'yes', '1'].includes(text)) return true;
  if (['false', 'no', '0'].includes(text)) return false;
  return String(value);
}
function parseNumber(value: RawValue | undefined): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  return typeof value === 'string' && /^-?\d+(?:\.\d+)?$/.test(value.trim()) && Number.isFinite(Number(value)) ? Number(value) : null;
}
export function normalizeMenu(sheet: RawSheet, headerRow: number, mapping: ColumnMapping): MenuDraft {
  const draft: MenuDraft = { items: [], categories: [] };
  const headings = sheet.rows.find((r) => r.sourceRow === headerRow)?.values ?? [];
  const photoCol = photoColumn(headings);
  // Half/Full style columns become quantity types unless a JSON column is mapped explicitly.
  const sizeCols = mapping.qty_types === null ? sizePriceColumns(headings) : [];
  for (const row of sheet.rows.filter((r) => r.sourceRow > headerRow)) {
    if (row.values.every((v) => v === null || String(v).trim() === '')) continue;
    const raw = (field: keyof ColumnMapping) => mapping[field] === null ? null : row.values[mapping[field]!] ?? null;
    const text = (field: keyof ColumnMapping) => String(raw(field) ?? '').trim();
    const categoryName = text('category');
    let category = draft.categories.find((c) => c.name.toLowerCase() === categoryName.toLowerCase());
    if (categoryName && !category) { category = { id: crypto.randomUUID(), name: categoryName, subcategories: [] }; draft.categories.push(category); }
    const subName = text('sub_category');
    let sub = category?.subcategories.find((s) => s.name.toLowerCase() === subName.toLowerCase());
    if (category && subName && !sub) { sub = { id: crypto.randomUUID(), name: subName }; category.subcategories.push(sub); }
    const sizes = sizeCols.filter((i) => row.values[i] !== null && String(row.values[i]).trim() !== '')
      .map((i) => ({ qty_type: String(headings[i]).trim(), price: parsePrice(row.values[i]) ?? row.values[i] }));
    const json = (field: 'addons' | 'qty_types'): unknown => {
      if (field === 'qty_types' && sizeCols.length) return sizes.length >= 2 ? sizes : [];
      const value = text(field);
      if (!value) return [];
      try { return JSON.parse(value); } catch { return value; }
    };
    const optionalNumber = (field: 'disc_percent' | 'flat_amount') => text(field) === '' ? 0 : field === 'flat_amount' ? parsePrice(raw(field)) : parseNumber(raw(field));
    const food = text('food_served').toLowerCase().replace(/[ -]+/g, '_');
    draft.items.push({ ...emptyMenuItem(), sourceRow: row.sourceRow, sourceSheet: sheet.name, rawValues: [...row.values],
      name: text('name'), total_price: parsePrice(raw('total_price')), preparation_time_minutes: parseNumber(raw('preparation_time_minutes')),
      category: category?.name ?? '', sub_category: sub?.name ?? subName, description: text('description'), food_served: food, photo_file: photoCol === null ? '' : String(row.values[photoCol] ?? '').trim(),
      owner_is_available: parseAvailability(raw('owner_is_available')),
      discount_type: text('discount_type') ? text('discount_type').toLowerCase() : null,
      disc_percent: optionalNumber('disc_percent'), flat_amount: optionalNumber('flat_amount'), addons: json('addons'), qty_types: json('qty_types'),
    });
  }
  return draft;
}
