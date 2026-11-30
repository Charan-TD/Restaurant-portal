import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseSpreadsheet } from '../src/features/menu-import/services/excel-parser.service';
import { detectSheet, detectWorkbook } from '../src/features/menu-import/services/auto-import.service';
import { normalizeMenu } from '../src/features/menu-import/services/menu-normalizer.service';
import { attachImagesByName } from '../src/features/menu-import/services/image-matcher.service';
import { emptyMenuItem, type RawSheet } from '../src/features/menu-import/models/menu.types';

describe('automatic menu import', () => {
  it('finds a header below title/blank rows, handles price units, preserves missing cells, and groups items', () => {
    const sheet: RawSheet = { name: 'Menu', rows: [
      { sourceRow: 1, values: ['Restaurant Menu'] }, { sourceRow: 2, values: [null] },
      { sourceRow: 3, values: ['Dish', 'Price (INR)', 'Section', 'Prep Time'] },
      { sourceRow: 4, values: ['Dosa', '₹60', 'Breakfast', 15] }, { sourceRow: 5, values: ['Idli', null, 'Breakfast', null] },
    ] };
    const detection = detectSheet(sheet);
    expect(detection).toMatchObject({ automatic: true, headerRow: 3, records: 2 });
    const draft = normalizeMenu(sheet, detection.headerRow, detection.mapping);
    expect(draft.items).toHaveLength(2);
    expect(draft.items[1]).toMatchObject({ name: 'Idli', total_price: null, preparation_time_minutes: null, category: 'Breakfast', sourceRow: 5 });
  });
  it('selects a populated recognized sheet over a cover sheet or empty sheet', () => {
    const cover = { name: 'Read me', rows: [{ sourceRow: 1, values: ['Instructions'] }] };
    const menu = { name: 'Menu', rows: [{ sourceRow: 1, values: ['Food', 'Rate'] }, { sourceRow: 2, values: ['Idli', 40] }] };
    expect(detectWorkbook({ filename: 'menu.xlsx', size: 1, sheets: [cover, menu] }).sheetIndex).toBe(1);
  });
  it('requires confirmation for unrecognized or ambiguous core headings', () => {
    for (const values of [['Unknown', 'Other'], ['Food', 'Price', 'Rate'], ['Food', 'Price', 'Price']]) {
      expect(detectSheet({ name: 'Menu', rows: [{ sourceRow: 1, values }] }).automatic).toBe(false);
    }
  });
});
describe('bulk image attachment', () => {
  const image = (name: string) => new File(['image'], name, { type: 'image/png' });
  it('matches unique names case-insensitively with spaces/underscores without changing item details', () => {
    const item = { ...emptyMenuItem(), name: 'Masala Dosa', total_price: 90 };
    const file = image('masala_dosa.PNG');
    const result = attachImagesByName({ items: [item], categories: [] }, [file]);
    expect(result.matched).toBe(1);
    expect(result.draft.items[0]).toMatchObject({ total_price: 90, img_id: file });
    expect(item.img_id).toBeNull();
  });
  it('reports unmatched and ambiguous images instead of guessing or using one photo for duplicate names', () => {
    const draft = { items: [{ ...emptyMenuItem(), name: 'Idli' }, { ...emptyMenuItem(), name: 'Idli' }], categories: [] };
    const result = attachImagesByName(draft, [image('Idli.png'), image('Other.png')]);
    expect(result.matched).toBe(0); expect(result.ambiguous).toEqual(['Idli.png']); expect(result.unmatched).toEqual(['Other.png']);
    const duplicateFiles = attachImagesByName({ items: [draft.items[0]], categories: [] }, [image('Idli.jpg'), image('Idli.png')]);
    expect(duplicateFiles.matched).toBe(0); expect(duplicateFiles.ambiguous).toHaveLength(2);
  });
});
describe('half / full plate menus and files without headings', () => {
  const csv = readFileSync('public/samples/menu-half-full.csv', 'utf8');
  const read = (text: string) => parseSpreadsheet(new TextEncoder().encode(text).buffer as ArrayBuffer, 'menu.csv').sheets[0];
  it('imports Half Plate / Full Plate automatically: Full is the price and both sizes become quantity types', () => {
    const sheet = read(csv);
    const detection = detectSheet(sheet);
    expect(detection).toMatchObject({ automatic: true, headerRow: 1, records: 12 });
    expect(detection.mapping).toMatchObject({ name: 1, category: 2, total_price: 4, description: 5 });
    const draft = normalizeMenu(sheet, detection.headerRow, detection.mapping);
    expect(draft.items).toHaveLength(12);
    expect(draft.items[0]).toMatchObject({ name: 'Idli', category: 'Breakfast', total_price: 50, description: 'Two or four pieces',
      qty_types: [{ qty_type: 'Half Plate', price: 30 }, { qty_type: 'Full Plate', price: 50 }] });
    expect(draft.items[11]).toMatchObject({ name: 'Filter Coffee', total_price: 35, qty_types: [] });
    expect(draft.categories.map((c) => c.name)).toEqual(['Breakfast', 'Dosa', 'Rice', 'Beverages']);
  });
  it('recognises "Price (Half)" / "Price (Full)" as sizes rather than two ambiguous price columns', () => {
    const detection = detectSheet({ name: 'Menu', rows: [{ sourceRow: 1, values: ['Item', 'Price (Half)', 'Price (Full)'] }, { sourceRow: 2, values: ['Idli', 30, 50] }] });
    expect(detection).toMatchObject({ automatic: true, mapping: { name: 0, total_price: 2 } });
  });
  it('pre-fills every column from the values when the file has no heading row, and keeps the first row as an item', () => {
    const sheet = read(csv.split('\n').slice(1).join('\n'));
    const detection = detectSheet(sheet);
    expect(detection).toMatchObject({ automatic: false, headerRow: 0, records: 12 });
    expect(detection.mapping).toMatchObject({ name: 1, category: 2, total_price: 4, description: 5 });
    expect(detection.notes.join(' ')).toMatch(/no heading row/);
    const draft = normalizeMenu(sheet, detection.headerRow, detection.mapping);
    expect(draft.items).toHaveLength(12);
    expect(draft.items[0]).toMatchObject({ name: 'Idli', total_price: 50, sourceRow: 1 });
  });
});
