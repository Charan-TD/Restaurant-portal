import type { MenuItem } from '../models/menu.types';

/**
 * The backend contract has one discount per item (discount_type + disc_percent / flat_amount)
 * and a price per size in qty_types. There is no per-size discount field, so the final
 * price of every size is derived from the item's single discount:
 *   percent → each size gets the same % off (so final amounts differ per size)
 *   flat    → the same amount is taken off every size
 * This is display-only; the request still sends the contract fields unchanged.
 */
export type Size = { qty_type: string; price: number };

export function sizesOf(item: Pick<MenuItem, 'qty_types'>): Size[] {
  return Array.isArray(item.qty_types)
    ? item.qty_types.filter((s): s is Size => !!s && typeof s === 'object' && typeof (s as Size).qty_type === 'string' && typeof (s as Size).price === 'number')
    : [];
}

export function finalPrice(price: number | null, item: Pick<MenuItem, 'discount_type' | 'disc_percent' | 'flat_amount'>): number | null {
  if (price === null || !Number.isFinite(price)) return null;
  const off = item.discount_type === 'percent' ? price * (item.disc_percent ?? 0) / 100
    : item.discount_type === 'flat' ? item.flat_amount ?? 0 : 0;
  return Math.round(Math.max(0, price - off) * 100) / 100;
}

export function discountLabel(item: Pick<MenuItem, 'discount_type' | 'disc_percent' | 'flat_amount'>): string {
  if (item.discount_type === 'percent') return `${item.disc_percent ?? '?'}% off`;
  if (item.discount_type === 'flat') return `₹${item.flat_amount ?? '?'} off`;
  return 'No discount';
}

export const money = (value: number | null) => value === null ? '—' : `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
