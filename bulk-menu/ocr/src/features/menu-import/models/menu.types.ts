export type RawValue = string | number | boolean | null;
export type RawRow = { sourceRow: number; values: RawValue[] };
export type RawSheet = { name: string; rows: RawRow[] };
export type RawWorkbook = { filename: string; size: number; sheets: RawSheet[] };
export const fields = ['name', 'total_price', 'category', 'sub_category', 'description', 'preparation_time_minutes', 'food_served', 'owner_is_available', 'discount_type', 'disc_percent', 'flat_amount', 'addons', 'qty_types'] as const;
export type Field = typeof fields[number];
export type ColumnMapping = Record<Field, number | null>;
export type Category = { id: string; name: string; subcategories: { id: string; name: string }[] };
// Malformed imported values stay in the draft and are rejected by Zod, never discarded.
export type MenuItem = {
  tempId: string; sourceRow: number | null; sourceSheet: string | null; rawValues: RawValue[];
  name: string; category: string; sub_category: string; total_price: number | null;
  preparation_time_minutes: number | null; img_id: File | null; description: string;
  food_served: string; owner_is_available: boolean | string | null; photo_file: string;
  discount_type: string | null; disc_percent: number | null; flat_amount: number | null;
  addons: unknown; qty_types: unknown;
};
export type MenuDraft = { items: MenuItem[]; categories: Category[] };
export type ValidationIssue = { itemId: string; sourceRow: number | null; message: string; field?: string };
export function emptyMenuItem(): MenuItem {
  return { tempId: crypto.randomUUID(), sourceRow: null, sourceSheet: null, rawValues: [], name: '', category: '', sub_category: '', total_price: null, preparation_time_minutes: null, img_id: null, description: '', food_served: '', owner_is_available: null, photo_file: '', discount_type: null, disc_percent: 0, flat_amount: 0, addons: [], qty_types: [] };
}
