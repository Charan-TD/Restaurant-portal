import type { ColumnMapping, RawRow, RawValue } from '../models/menu.types';
import { parsePrice } from './menu-normalizer.service';

/**
 * Guesses columns from the cell values when headings are missing or unclear.
 * The result is only ever used to pre-fill the Column setup screen; the vendor
 * still confirms it, so a wrong guess never reaches the backend silently.
 */
type Profile = { index: number; filled: number; numeric: boolean; serial: boolean; unique: number; avgLength: number };

const isBlank = (v: RawValue | undefined) => v === null || v === undefined || String(v).trim() === '';
export const columnLetter = (index: number): string => (index >= 26 ? columnLetter(Math.floor(index / 26) - 1) : '') + String.fromCharCode(65 + (index % 26));

function profile(rows: RawRow[], index: number): Profile {
  const cells = rows.map((r) => r.values[index]).filter((v) => !isBlank(v)) as Exclude<RawValue, null>[];
  const prices = cells.map((v) => parsePrice(v));
  const numeric = cells.length > 0 && prices.filter((p) => p !== null).length / cells.length >= 0.8;
  // A 1, 2, 3 … column is a serial number, not a price.
  const serial = numeric && cells.length > 1 && prices.every((p, i) => p !== null && Number.isInteger(p) && (i === 0 || p === prices[i - 1]! + 1));
  const texts = cells.map((v) => String(v).trim().toLowerCase());
  return { index, filled: rows.length ? cells.length / rows.length : 0, numeric, serial,
    unique: texts.length ? new Set(texts).size / texts.length : 0,
    avgLength: texts.length ? texts.reduce((n, t) => n + t.length, 0) / texts.length : 0 };
}

export type Inference = { mapping: ColumnMapping; priceColumns: number[]; notes: string[] };

/** Fills only the fields that are still unmapped, never reusing a mapped column. */
export function inferColumns(dataRows: RawRow[], start: ColumnMapping, describe: (index: number) => string): Inference {
  const rows = dataRows.filter((r) => r.values.some((v) => !isBlank(v)));
  const width = Math.max(0, ...rows.map((r) => r.values.length));
  const used = new Set(Object.values(start).filter((v) => v !== null));
  const profiles = Array.from({ length: width }, (_, i) => profile(rows, i)).filter((p) => p.filled > 0);
  const mapping = { ...start };
  const notes: string[] = [];
  const free = (p: Profile) => !used.has(p.index);
  const take = (field: keyof ColumnMapping, p: Profile | undefined) => { if (p && mapping[field] === null) { mapping[field] = p.index; used.add(p.index); } };

  const priceColumns = profiles.filter((p) => p.numeric && !p.serial)
    // The most complete price column is the main price; on a tie prefer the right-most (e.g. Full after Half).
    .sort((a, b) => b.filled - a.filled || b.index - a.index).map((p) => p.index);
  if (mapping.total_price === null) {
    const candidates = priceColumns.filter((i) => !used.has(i));
    take('total_price', profiles.find((p) => p.index === candidates[0]));
    if (candidates.length > 1) notes.push(`Columns ${candidates.map(describe).join(' and ')} all contain prices. ${describe(candidates[0])} was chosen as the price because it is filled for the most items; change it below if needed.`);
  }
  const text = profiles.filter((p) => !p.numeric && free(p));
  take('name', text.filter((p) => p.filled >= 0.8 && p.unique >= 0.8).sort((a, b) => b.unique - a.unique || a.index - b.index)[0]);
  take('category', text.filter((p) => free(p) && p.unique <= 0.5 && p.avgLength <= 30 && rows.length > 1).sort((a, b) => a.index - b.index)[0]);
  take('description', text.filter((p) => free(p) && p.avgLength > 0).sort((a, b) => b.avgLength - a.avgLength)[0]);
  return { mapping, priceColumns, notes };
}
