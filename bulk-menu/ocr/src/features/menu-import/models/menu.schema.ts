import { z } from 'zod';
import type { MenuDraft, MenuItem, ValidationIssue } from './menu.types';

export function hasTwoDecimals(value: number) {
  // Use the decimal spelling, not floating-point multiplication/rounding that
  // could accept 1.0000000000000002 or round away a third decimal place.
  const [coefficient, exponent = '0'] = String(value).toLowerCase().split('e');
  return Math.max(0, (coefficient.split('.')[1]?.length ?? 0) - Number(exponent)) <= 2;
}
const amount = z.number({ error: 'Enter a valid amount.' }).finite().nonnegative('Amount cannot be negative.').refine(hasTwoDecimals, 'Amount must have at most two decimal places.');
const addonId = z.union([z.string().trim().min(1), z.number().finite()]);
export const menuItemSchema = z.object({
  name: z.string().trim().min(1, 'Item name is required.'),
  category: z.string().trim().min(1, 'Assign a category before submission.'),
  total_price: amount,
  preparation_time_minutes: z.number({ error: 'Preparation time is required.' }).int('Preparation time must be an integer.').positive('Preparation time must be positive.'),
  // Photo is optional for now (to be handled in a later step), but an attached file must still be a real image.
  img_id: z.custom<File | null>((file) => file === null || (typeof File !== 'undefined' && file instanceof File && file.size > 0 && file.type.startsWith('image/')), 'Attached photo must be a non-empty image file.'),
  description: z.string(), sub_category: z.string(),
  disc_percent: z.number({ error: 'Discount percent must be a number.' }).finite().min(0).max(100),
  // Only total_price has a two-decimal constraint in the supplied contract.
  flat_amount: z.number({ error: 'Flat amount must be a number.' }).finite().nonnegative(),
  discount_type: z.enum(['percent', 'flat']).nullable(),
  owner_is_available: z.boolean({ error: 'Availability must be true or false.' }).nullable(),
  food_served: z.union([z.enum(['veg', 'non_veg', 'egg']), z.literal('')]),
  addons: z.array(addonId, { error: 'Addons must be a JSON array of IDs.' }),
  qty_types: z.array(z.object({ qty_type: z.string().trim().min(1, 'Each size needs a name.'), price: z.number({ error: 'Each size needs a price.' }).finite().nonnegative('Size price cannot be negative.') }).strict(), { error: 'Sizes must be a list of { qty_type, price } entries.' }),
}).superRefine((item, ctx) => {
  const issue = (field: string, message: string) => ctx.addIssue({ code: 'custom', path: [field], message });
  if (item.discount_type === 'percent' && item.flat_amount !== 0) issue('flat_amount', 'Percent discount requires flat_amount = 0.');
  if (item.discount_type === 'flat') {
    if (item.disc_percent !== 0) issue('disc_percent', 'Flat discount requires disc_percent = 0.');
    if (item.flat_amount > item.total_price) issue('flat_amount', 'Flat discount cannot exceed total_price.');
    // Not in the supplied contract, but the same flat amount comes off every size, so it must fit the cheapest one.
    const cheapest = item.qty_types.reduce<{ qty_type: string; price: number } | null>((min, s) => !min || s.price < min.price ? s : min, null);
    if (cheapest && item.flat_amount > cheapest.price) issue('flat_amount', `Flat discount is more than the ${cheapest.qty_type} price (${cheapest.price}).`);
  }
  const names = item.qty_types.map((s) => s.qty_type.trim().toLowerCase());
  if (new Set(names).size !== names.length) issue('qty_types', 'Two sizes have the same name.');
  if (item.discount_type === null) {
    if (item.disc_percent !== 0) issue('disc_percent', 'No discount requires disc_percent = 0.');
    if (item.flat_amount !== 0) issue('flat_amount', 'No discount requires flat_amount = 0.');
  }
});
export function validateItem(item: MenuItem): ValidationIssue[] {
  const result = menuItemSchema.safeParse(item);
  return result.success ? [] : result.error.issues.map((issue) => ({ itemId: item.tempId, sourceRow: item.sourceRow, field: String(issue.path[0] ?? ''), message: `${issue.path.join('.')}: ${issue.message}` }));
}
export function validateDraft(draft: MenuDraft): ValidationIssue[] {
  return draft.items.flatMap((item) => {
    const issues = validateItem(item);
    const add = (message: string) => issues.push({ itemId: item.tempId, sourceRow: item.sourceRow, message });
    const category = draft.categories.find((c) => c.name === item.category);
    if (item.category && !category) add('Category no longer exists.');
    if (item.sub_category && !category?.subcategories.some((s) => s.name === item.sub_category)) add('Subcategory must belong to the selected category.');
    if (item.name.trim() && draft.items.some((other) => other.tempId !== item.tempId && other.category.trim().toLowerCase() === item.category.trim().toLowerCase() && other.name.trim().toLowerCase() === item.name.trim().toLowerCase())) add('Duplicate item name within this category. Review both records.');
    return issues;
  });
}
const numericText = z.string().refine((v) => v.trim() === '' || (Number.isFinite(Number(v)) && /^-?\d+(?:\.\d+)?$/.test(v.trim())), 'Enter a number or leave blank to correct later.');
// Draft edits may be incomplete. The strict API schema above gates submission.
export const itemEditSchema = z.object({
  name: z.string(), total_price: numericText, preparation_time_minutes: numericText,
  description: z.string(), food_served: z.string(), category: z.string(), sub_category: z.string(),
  owner_is_available: z.string(), discount_type: z.string(), disc_percent: numericText, flat_amount: numericText,
  addons: z.string().refine((v) => { try { return Array.isArray(JSON.parse(v)); } catch { return false; } }, 'Enter a JSON array of add-on IDs.'),
  qty_types: z.array(z.object({ qty_type: z.string(), price: numericText })),
});
export type ItemEditValues = z.infer<typeof itemEditSchema>;
