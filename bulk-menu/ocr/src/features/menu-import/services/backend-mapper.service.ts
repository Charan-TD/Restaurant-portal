import type { MenuItem } from '../models/menu.types';
import { validateItem } from '../models/menu.schema';

export type NullDiscountEncoding = 'unconfirmed' | 'omit' | 'empty';
export type MultipartOptions = { nullDiscountEncoding?: NullDiscountEncoding };
export type RequestField = { name: string; value: string; type: 'string' | 'number' | 'boolean' | 'JSON array' | 'File' | 'unconfirmed' | 'omitted' };

// Explicit allowlist: never spread the normalized object into a request.
export function normalizedItemJSON(item: MenuItem) {
  return { name: item.name, category: item.category, total_price: item.total_price, preparation_time_minutes: item.preparation_time_minutes,
    description: item.description, sub_category: item.sub_category, discount_type: item.discount_type, disc_percent: item.disc_percent,
    flat_amount: item.flat_amount, owner_is_available: item.owner_is_available, food_served: item.food_served,
    addons: item.addons, qty_types: item.qty_types };
}
export function previewMenuItemFields(item: MenuItem, options: MultipartOptions = {}): RequestField[] {
  const values = normalizedItemJSON(item);
  const rows: RequestField[] = Object.entries(values).filter(([key, value]) => key !== 'discount_type' && value !== '' && value !== null).map(([name, value]) => ({
    name, value: typeof value === 'object' ? JSON.stringify(value) : String(value),
    type: name === 'addons' || name === 'qty_types' ? 'JSON array' : typeof value === 'number' ? 'number' : typeof value === 'boolean' ? 'boolean' : 'string',
  }));
  // Required missing fields must still appear explicitly in the preview.
  for (const name of ['name', 'category', 'total_price', 'preparation_time_minutes']) {
    if (!rows.some((row) => row.name === name)) rows.push({ name, value: '(missing)', type: name === 'name' || name === 'category' ? 'string' : 'number' });
  }
  rows.push(item.discount_type !== null ? { name: 'discount_type', value: item.discount_type, type: 'string' }
    : options.nullDiscountEncoding === 'omit' ? { name: 'discount_type', value: '(omitted: configured parser treats omission as null)', type: 'omitted' }
    : options.nullDiscountEncoding === 'empty' ? { name: 'discount_type', value: '(empty string: configured parser treats it as null)', type: 'string' }
    : { name: 'discount_type', value: 'null — multipart parser contract not confirmed', type: 'unconfirmed' });
  rows.push({ name: 'img_id', value: item.img_id ? `${item.img_id.name} (${item.img_id.type}, ${item.img_id.size} bytes)` : '(no photo — added in a later step)', type: item.img_id ? 'File' : 'omitted' });
  return rows;
}
export function buildMenuItemFormData(item: MenuItem, options: MultipartOptions = {}): FormData {
  const errors = validateItem(item);
  if (errors.length) throw new Error(errors.map((i) => i.message).join(' '));
  if (item.discount_type === null && (!options.nullDiscountEncoding || options.nullDiscountEncoding === 'unconfirmed')) {
    throw new Error('Confirm how the backend multipart parser handles discount_type=null before building this request.');
  }
  const form = new FormData();
  const values = normalizedItemJSON(item);
  for (const [name, value] of Object.entries(values)) {
    if (name === 'discount_type') {
      if (value !== null) form.append(name, String(value));
      else if (options.nullDiscountEncoding === 'empty') form.append(name, '');
    } else if (name === 'addons' || name === 'qty_types') form.append(name, JSON.stringify(value));
    else if (value !== null && value !== '') form.append(name, String(value));
  }
  if (item.img_id) form.append('img_id', item.img_id, item.img_id.name);
  return form;
}
