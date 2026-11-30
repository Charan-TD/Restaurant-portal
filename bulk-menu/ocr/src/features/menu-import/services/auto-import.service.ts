import type { ColumnMapping, RawSheet, RawWorkbook } from '../models/menu.types';
import { matchingColumns, sizePriceColumns, suggestMapping } from './column-mapper.service';
import { columnLetter, inferColumns } from './column-inference.service';

/** headerRow 0 means the sheet has no heading row and data starts at row 1. */
export type ImportDetection = { sheetIndex: number; headerRow: number; mapping: ColumnMapping; automatic: boolean; recognized: number; records: number; notes: string[] };
export function detectSheet(sheet: RawSheet, sheetIndex = 0): ImportDetection {
  const candidates = sheet.rows.slice(0, 50).map((row) => {
    const mapping = suggestMapping(row.values);
    const recognized = Object.values(mapping).filter((v) => v !== null).length;
    const sizes = sizePriceColumns(row.values);
    const prices = matchingColumns(row.values, 'total_price').filter((i) => !sizes.includes(i));
    const automatic = matchingColumns(row.values, 'name').length === 1 && (prices.length === 1 || (!prices.length && sizes.length > 0));
    const dataRows = sheet.rows.filter((r) => r.sourceRow > row.sourceRow);
    const records = dataRows.filter((r) => r.values.some((v) => v !== null && String(v).trim() !== '')).length;
    if (prices.length === 1) mapping.total_price = prices[0];
    else if (sizes.length) {
      // Main price = the size filled for the most items; on a tie the right-most (Full after Half).
      const filled = (i: number) => dataRows.filter((r) => r.values[i] !== null && String(r.values[i]).trim() !== '').length;
      mapping.total_price = [...sizes].sort((a, b) => filled(b) - filled(a) || b - a)[0];
    }
    return { sheetIndex, headerRow: row.sourceRow, mapping, automatic, recognized, records, notes: [] as string[] };
  });
  candidates.sort((a, b) => Number(b.automatic) - Number(a.automatic) || b.recognized - a.recognized || a.headerRow - b.headerRow);
  const best = candidates[0];
  if (best?.automatic) return best;
  return withInferredColumns(sheet, sheetIndex, best);
}

/** Headings were missing or unclear: pre-fill the Column setup screen from the cell values. */
function withInferredColumns(sheet: RawSheet, sheetIndex: number, best: ImportDetection | undefined): ImportDetection {
  // No recognised heading anywhere means the file most likely has no heading row at all.
  const headerless = !best || best.recognized === 0;
  const headerRow = headerless ? 0 : best.headerRow;
  const headings = sheet.rows.find((r) => r.sourceRow === headerRow)?.values ?? [];
  const describe = (i: number) => headings[i] !== null && headings[i] !== undefined && String(headings[i]).trim() ? `${columnLetter(i)} (“${String(headings[i]).trim()}”)` : columnLetter(i);
  const start = headerless ? suggestMapping([]) : { ...best.mapping };
  const notes: string[] = [];
  if (headerless) notes.push('This file has no heading row, so the columns were matched from their values.');
  else {
    for (const field of ['name', 'total_price'] as const) {
      const found = matchingColumns(headings, field);
      if (found.length > 1) { start[field] = null; notes.push(`More than one column looks like the ${field === 'name' ? 'item name' : 'price'}: ${found.map(describe).join(', ')}.`); }
      else if (!found.length) notes.push(`No heading was recognised as the ${field === 'name' ? 'item name' : 'price'}.`);
    }
  }
  const dataRows = sheet.rows.filter((r) => r.sourceRow > headerRow);
  const inferred = inferColumns(dataRows, start, describe);
  notes.push(...inferred.notes);
  const missing = (['name', 'total_price'] as const).filter((f) => inferred.mapping[f] === null).map((f) => (f === 'name' ? 'item name' : 'price'));
  notes.push(missing.length ? `Choose the ${missing.join(' and ')} column below.` : 'Check the columns below, then extract.');
  return { sheetIndex, headerRow, mapping: inferred.mapping, automatic: false,
    recognized: Object.values(inferred.mapping).filter((v) => v !== null).length,
    records: dataRows.filter((r) => r.values.some((v) => v !== null && String(v).trim() !== '')).length, notes };
}
export function detectWorkbook(book: RawWorkbook): ImportDetection {
  return book.sheets.map(detectSheet).sort((a, b) => Number(b.automatic && b.records > 0) - Number(a.automatic && a.records > 0) || b.recognized - a.recognized || b.records - a.records || a.sheetIndex - b.sheetIndex)[0];
}
